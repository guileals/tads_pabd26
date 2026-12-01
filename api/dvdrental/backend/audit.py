from django.utils import timezone

from .models import AuthenticationAudit


def record_authentication_event(
    *,
    request,
    event_type,
    succeeded,
    user=None,
    username="",
):
    remote_addr = request.META.get("REMOTE_ADDR")
    user_agent = request.META.get("HTTP_USER_AGENT", "")

    AuthenticationAudit.objects.create(
        occurred_at=timezone.now(),
        event_type=event_type,
        succeeded=succeeded,
        user=user,
        username=username[:150],
        ip_address=remote_addr or None,
        user_agent=user_agent,
    )
