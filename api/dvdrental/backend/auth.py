from rest_framework.exceptions import APIException
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import AccessToken
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from django.contrib.auth import get_user_model

from .audit import record_authentication_event
from .models import AuthenticationAudit


class AuthenticationAuditViewMixin:
    audit_event_type = None

    def post(self, request, *args, **kwargs):
        try:
            return super().post(request, *args, **kwargs)
        except APIException:
            serializer_class = self.get_serializer_class()
            username_field = getattr(serializer_class, "username_field", None)
            try:
                request_data = request.data
            except APIException:
                request_data = {}
            username = (
                request_data.get(username_field, "")
                if username_field and hasattr(request_data, "get")
                else ""
            )
            if not isinstance(username, str):
                username = ""

            record_authentication_event(
                request=request,
                event_type=self.audit_event_type,
                succeeded=False,
                username=username,
            )
            raise


class AuditedTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        request = self.context["request"]
        record_authentication_event(
            request=request,
            event_type=AuthenticationAudit.EventType.LOGIN,
            succeeded=True,
            user=self.user,
            username=self.user.get_username(),
        )
        return data


class AuditedTokenRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        access_token = AccessToken(data["access"])
        user_id = access_token.get(api_settings.USER_ID_CLAIM)
        user = get_user_model()._default_manager.filter(pk=user_id).first()
        username = user.get_username() if user else ""

        record_authentication_event(
            request=self.context["request"],
            event_type=AuthenticationAudit.EventType.TOKEN_REFRESH,
            succeeded=True,
            user=user,
            username=username,
        )
        return data


class AuditedTokenObtainPairView(
    AuthenticationAuditViewMixin,
    TokenObtainPairView,
):
    audit_event_type = AuthenticationAudit.EventType.LOGIN
    serializer_class = AuditedTokenObtainPairSerializer


class AuditedTokenRefreshView(
    AuthenticationAuditViewMixin,
    TokenRefreshView,
):
    audit_event_type = AuthenticationAudit.EventType.TOKEN_REFRESH
    serializer_class = AuditedTokenRefreshSerializer
