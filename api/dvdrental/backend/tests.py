from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate
from rest_framework_simplejwt.tokens import RefreshToken

from .auth import AuditedTokenObtainPairView, AuditedTokenRefreshView
from .models import AuthenticationAudit
from .views import AuthenticationAuditListView


class AuthenticationAuditViewTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model()(
            id=42,
            username="audited-user",
            is_active=True,
        )

    @patch("backend.auth.record_authentication_event")
    @patch("rest_framework_simplejwt.serializers.authenticate")
    def test_successful_login_is_audited(self, authenticate, record_event):
        authenticate.return_value = self.user
        request = self.factory.post(
            "/api/auth/token/",
            {"username": "audited-user", "password": "correct-password"},
            format="json",
        )

        response = AuditedTokenObtainPairView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        record_event.assert_called_once()
        self.assertEqual(
            record_event.call_args.kwargs["event_type"],
            AuthenticationAudit.EventType.LOGIN,
        )
        self.assertTrue(record_event.call_args.kwargs["succeeded"])

    @patch("backend.auth.record_authentication_event")
    @patch("rest_framework_simplejwt.serializers.authenticate")
    def test_failed_login_is_audited(self, authenticate, record_event):
        authenticate.return_value = None
        request = self.factory.post(
            "/api/auth/token/",
            {"username": "unknown-user", "password": "incorrect"},
            format="json",
        )

        response = AuditedTokenObtainPairView.as_view()(request)

        self.assertEqual(response.status_code, 401)
        record_event.assert_called_once()
        self.assertEqual(
            record_event.call_args.kwargs["username"],
            "unknown-user",
        )
        self.assertFalse(record_event.call_args.kwargs["succeeded"])


    @patch("backend.auth.record_authentication_event")
    @patch("backend.auth.get_user_model")
    @patch("rest_framework_simplejwt.serializers.get_user_model")
    def test_successful_refresh_is_audited(
        self,
        serializer_get_user_model_mock,
        auth_get_user_model_mock,
        record_event,
    ):
        serializer_get_user_model_mock.return_value.objects.get.return_value = (
            self.user
        )
        audit_user_model = auth_get_user_model_mock.return_value
        audit_user_model._default_manager.filter.return_value.first.return_value = (
            self.user
        )
        refresh = str(RefreshToken.for_user(self.user))
        request = self.factory.post(
            "/api/auth/token/refresh/",
            {"refresh": refresh},
            format="json",
        )

        response = AuditedTokenRefreshView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        record_event.assert_called_once()
        self.assertEqual(
            record_event.call_args.kwargs["event_type"],
            AuthenticationAudit.EventType.TOKEN_REFRESH,
        )
        self.assertTrue(record_event.call_args.kwargs["succeeded"])

    @patch("backend.auth.record_authentication_event")
    def test_failed_refresh_is_audited(self, record_event):
        request = self.factory.post(
            "/api/auth/token/refresh/",
            {"refresh": "not-a-valid-token"},
            format="json",
        )

        response = AuditedTokenRefreshView.as_view()(request)

        self.assertEqual(response.status_code, 401)
        record_event.assert_called_once()
        self.assertEqual(
            record_event.call_args.kwargs["event_type"],
            AuthenticationAudit.EventType.TOKEN_REFRESH,
        )
        self.assertFalse(record_event.call_args.kwargs["succeeded"])


class AuthenticationAuditEndpointTests(SimpleTestCase):
    def setUp(self):
        self.factory = APIRequestFactory()

    def test_non_admin_cannot_list_audit_events(self):
        user = get_user_model()(id=43, username="regular-user", is_staff=False)
        request = self.factory.get("/api/auth/audit/")
        force_authenticate(request, user=user)

        response = AuthenticationAuditListView.as_view()(request)

        self.assertEqual(response.status_code, 403)

    @patch.object(AuthenticationAuditListView, "get_queryset")
    def test_admin_can_list_audit_events(self, get_queryset):
        user = get_user_model()(id=44, username="admin-user", is_staff=True)
        event = AuthenticationAudit(
            id=1,
            occurred_at=timezone.now(),
            event_type=AuthenticationAudit.EventType.LOGIN,
            succeeded=True,
            user_id=user.pk,
            username=user.username,
            ip_address="127.0.0.1",
            user_agent="test-client",
        )
        get_queryset.return_value = [event]
        request = self.factory.get("/api/auth/audit/?page=1")
        force_authenticate(request, user=user)

        response = AuthenticationAuditListView.as_view()(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["username"], "admin-user")
