import logging
from django.db import transaction
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from email_outreach.permissions import IsInternalService, ClientAwareRateThrottle
from email_outreach.models import ClientSMTPConfig

logger = logging.getLogger(__name__)

class SMTPTestAndSaveView(APIView):
    permission_classes = [IsInternalService]
    throttle_classes = [ClientAwareRateThrottle]

    def get(self, request, *args, **kwargs):
        client_id = request.query_params.get('client_id')
        if not client_id:
            return Response({"error": "client_id query parameter is required."}, status=status.HTTP_400_BAD_REQUEST)
        
        config = ClientSMTPConfig.objects.filter(client_id=client_id, is_active=True).first()
        if not config:
            return Response({"error": "SMTP config not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "client_id": str(config.client_id),
            "clinic_name": config.clinic_name,
            "from_address": config.from_address,
            "host": config.host,
            "port": config.port,
            "is_active": config.is_active,
        }, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        client_id = request.data.get('client_id', '00000000-0000-0000-0000-000000000001')
        from_address = str(request.data.get('from_address') or request.data.get('username') or '').strip()
        host = request.data.get('host') or 'smtp.gmail.com'
        port = int(request.data.get('port') or 587)
        username = from_address
        password = str(request.data.get('password') or '').replace(' ', '').strip()
        clinic_name = request.data.get('clinic_name') or 'DPC Practice'
        use_ssl = (port == 465)

        if not from_address or not password:
            return Response({"error": "Sender email address and App Password are required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            with transaction.atomic():
                config_obj, created = ClientSMTPConfig.objects.update_or_create(
                    client_id=client_id,
                    defaults={
                        'clinic_name': clinic_name,
                        'from_address': from_address,
                        'host': host,
                        'port': port,
                        'username': username,
                        'password': password,
                        'use_ssl': use_ssl,
                        'is_active': True,
                    }
                )
            logger.info("=== SMTP CONFIG SAVED for client %s: from=%s, created=%s ===", client_id, from_address, created)
            return Response({"detail": "SMTP configuration saved successfully."}, status=status.HTTP_200_OK)
        except Exception as e:
            logger.error("DB Error saving SMTP for client %s: %s", client_id, str(e))
            return Response({"error": f"Database error: {str(e)}"}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
