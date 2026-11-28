"""Provider independent payment layer. Revenue is recorded against the OWNER's configuration (settings table).
NEXORA never touches card data. Online gateways plug in through the adapter interface below."""
from abc import ABC, abstractmethod


class GatewayAdapter(ABC):
    name = "base"

    @abstractmethod
    def create_checkout(self, order, return_url: str) -> dict:
        """Return {'url': hosted checkout page, 'gateway_ref': id}. Card data stays on the gateway's page."""

    @abstractmethod
    def verify_webhook(self, headers: dict, body: bytes) -> dict | None:
        """Return {'gateway_ref': str, 'paid': bool} only if the signature is valid, else None."""


_registry: dict[str, GatewayAdapter] = {}


def register(adapter: GatewayAdapter):
    _registry[adapter.name] = adapter


def get_gateway(name: str) -> GatewayAdapter | None:
    return _registry.get(name)
