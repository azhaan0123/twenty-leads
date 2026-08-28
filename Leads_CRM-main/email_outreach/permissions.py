import hmac
from rest_framework import permissions
from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle

class IsInternalService(permissions.BasePermission):
    """
    Permission class requiring a valid internal service token.
    Validates X-Internal-Token or Authorization: Bearer <token> using constant-time comparison.
    """
    def has_permission(self, request, view):
        internal_token = getattr(settings, 'INTERNAL_SERVICE_TOKEN', '')
        if not internal_token:
            return False

        x_token = request.headers.get('X-Internal-Token', '')
        if x_token and hmac.compare_digest(x_token, internal_token):
            return True

        auth_header = request.headers.get('Authorization', '')
        if auth_header.startswith('Bearer '):
            token_candidate = auth_header[7:].strip()
            if hmac.compare_digest(token_candidate, internal_token):
                return True

        return False


class ClientAwareRateThrottle(SimpleRateThrottle):
    rate = '20/min'
    
    def get_cache_key(self, request, view):
        client_id = getattr(request, 'custom_client_id', None)
        
        if not client_id:
            client_id = request.data.get('client_id') or request.query_params.get('client_id')
            
        if not client_id:
            return self.get_ident(request)
        return f"throttle_{self.scope}_{client_id}"
