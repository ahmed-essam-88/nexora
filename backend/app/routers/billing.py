import io

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Order, Payment, Plan, User
from ..payments import get_gateway
from ..schemas import OrderIn, PaymentRefIn
from ..security import current_user
from ..services import all_settings, money, notify

router = APIRouter(prefix="/api/billing", tags=["billing"])


def order_out(db, o: Order):
    pay = db.query(Payment).filter_by(order_id=o.id).order_by(Payment.id.desc()).first()
    return {"id": o.id, "plan": o.plan.name, "plan_code": o.plan.code, "amount": money(o.amount_cents, o.currency), "amount_cents": o.amount_cents,
            "currency": o.currency, "status": o.status, "created_at": o.created_at,
            "payment": ({"id": pay.id, "method": pay.method, "status": pay.status, "reference": pay.reference} if pay else None)}


@router.get("/methods")
def methods(db: Session = Depends(get_db)):
    s = all_settings(db)
    return {"cash": s["cash_enabled"] == "true", "bank_transfer": s["bank_transfer_enabled"] == "true",
            "gateway": s["gateway_enabled"] == "true" and get_gateway(s["gateway_name"]) is not None,
            "bank_instructions": s["bank_instructions"], "business": s["owner_business_name"]}


@router.post("/orders")
def create_order(data: OrderIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    plan = db.query(Plan).filter_by(code=data.plan_code, active=True).first()
    if not plan:
        raise HTTPException(404, "Plan not found")
    if plan.price_cents == 0:
        raise HTTPException(400, "The free plan does not need payment")
    s = all_settings(db)
    if data.method == "cash" and s["cash_enabled"] != "true" or data.method == "bank_transfer" and s["bank_transfer_enabled"] != "true":
        raise HTTPException(400, "This payment method is disabled")
    o = Order(user_id=u.id, plan_id=plan.id, amount_cents=plan.price_cents, currency=plan.currency)
    db.add(o)
    db.flush()
    pay = Payment(order_id=o.id, method=data.method, amount_cents=o.amount_cents, status="pending")
    db.add(pay)
    out = {}
    if data.method == "gateway":
        gw = get_gateway(s["gateway_name"]) if s["gateway_enabled"] == "true" else None
        if not gw:
            db.rollback()
            raise HTTPException(501, "No online payment gateway is configured. Use bank transfer or cash, or ask the owner to configure a gateway adapter.")
        r = gw.create_checkout(o, return_url="")
        pay.gateway_ref = r["gateway_ref"]
        out["checkout_url"] = r["url"]
    db.commit()
    notify(db, u.id, "Order created", f"Order #{o.id} for {plan.name} is waiting for payment confirmation.")
    return {**order_out(db, o), **out, "bank_instructions": s["bank_instructions"] if data.method == "bank_transfer" else ""}


@router.get("/orders")
def my_orders(u: User = Depends(current_user), db: Session = Depends(get_db)):
    return [order_out(db, o) for o in db.query(Order).filter_by(user_id=u.id).order_by(Order.id.desc())]


@router.post("/orders/{oid}/reference")
def submit_reference(oid: int, data: PaymentRefIn, u: User = Depends(current_user), db: Session = Depends(get_db)):
    o = db.query(Order).filter_by(id=oid, user_id=u.id).first()
    if not o:
        raise HTTPException(404, "Order not found")
    pay = db.query(Payment).filter_by(order_id=o.id).order_by(Payment.id.desc()).first()
    if pay.method != "bank_transfer" or pay.status not in ("pending", "rejected"):
        raise HTTPException(400, "A reference cannot be submitted for this order")
    pay.reference, pay.status = data.reference, "submitted"
    db.commit()
    return order_out(db, o)


@router.post("/webhook/{gateway}")
async def webhook(gateway: str, request: Request, db: Session = Depends(get_db)):
    gw = get_gateway(gateway)
    if not gw:
        raise HTTPException(404, "Unknown gateway")
    body = await request.body()
    ev = gw.verify_webhook(dict(request.headers), body)
    if not ev:
        raise HTTPException(400, "Invalid signature")  # never trust unsigned payment claims
    pay = db.query(Payment).filter_by(gateway_ref=ev["gateway_ref"]).first()
    if pay and ev["paid"]:
        from .admin import mark_paid
        mark_paid(db, pay, None)
    return {"ok": True}


@router.get("/orders/{oid}/invoice")
def invoice(oid: int, u: User = Depends(current_user), db: Session = Depends(get_db)):
    o = db.get(Order, oid)
    if not o or (o.user_id != u.id and u.role != "admin"):
        raise HTTPException(404, "Order not found")
    s = all_settings(db)
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table
    from xml.sax.saxutils import escape
    st = getSampleStyleSheet()
    buf = io.BytesIO()
    pay = db.query(Payment).filter_by(order_id=o.id).order_by(Payment.id.desc()).first()
    seller = s["owner_business_name"] or s["site_name"]
    rows = [["Description", "Amount"], [f"{o.plan.name} plan (1 month)", money(o.amount_cents, o.currency)], ["Total", money(o.amount_cents, o.currency)]]
    SimpleDocTemplate(buf, pagesize=A4).build([
        Paragraph(f"Invoice INV-{o.id:06d}", st["Title"]),
        Paragraph(f"Seller: {escape(seller)}", st["BodyText"]),
        Paragraph(f"Customer: {escape(o.user.email)}", st["BodyText"]),
        Paragraph(f"Date: {o.created_at:%Y-%m-%d}", st["BodyText"]),
        Paragraph(f"Status: {o.status.upper()} ({pay.method if pay else 'n/a'}, payment {pay.status if pay else 'n/a'})", st["BodyText"]),
        Spacer(1, 16), Table(rows)])
    return Response(buf.getvalue(), media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="invoice-{o.id}.pdf"'})
