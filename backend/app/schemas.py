from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=200)
    name: str = Field(default="", max_length=120)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class EmailIn(BaseModel):
    email: EmailStr


class TokenIn(BaseModel):
    token: str


class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=10, max_length=200)


class PasswordChangeIn(BaseModel):
    current_password: str
    new_password: str = Field(min_length=10, max_length=200)


class ProfileIn(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=1000)
    preferences: dict | None = None


class ConvIn(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    mode: str = "general"
    model: str = ""
    project_id: int | None = None


class ConvPatch(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    mode: str | None = None
    model: str | None = None
    favorite: bool | None = None
    project_id: int | None = None


class MessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=20000)
    file_ids: list[int] = []


class ProjectIn(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=2000)


class PromptIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    content: str = Field(min_length=1, max_length=8000)
    mode: str = "general"
    favorite: bool = False


class ShareIn(BaseModel):
    permission: str = Field(default="view", pattern="^(view|comment)$")
    expires_in_days: int | None = Field(default=None, ge=1, le=365)


class CommentIn(BaseModel):
    author: str = Field(min_length=1, max_length=80)
    body: str = Field(min_length=1, max_length=2000)


class ReportIn(BaseModel):
    kind: str = Field(default="complaint", pattern="^(complaint|abuse|bug)$")
    target: str = Field(default="", max_length=200)
    body: str = Field(min_length=3, max_length=4000)


class AskIn(BaseModel):
    question: str = Field(min_length=1, max_length=4000)


class ImageIn(BaseModel):
    prompt: str = Field(min_length=3, max_length=1000)


class OrderIn(BaseModel):
    plan_code: str
    method: str = Field(pattern="^(cash|bank_transfer|gateway)$")


class PaymentRefIn(BaseModel):
    reference: str = Field(min_length=3, max_length=200)
