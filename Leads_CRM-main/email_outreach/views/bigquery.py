from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from email_outreach.permissions import IsInternalService
from email_outreach.models import Lead
from email_outreach.services.bigquery import bq_service

class LeadBigQuerySyncAPIView(APIView):
    permission_classes = [IsInternalService]
    
    def post(self, request, *args, **kwargs):
        leads = Lead.objects.all()
        success, count, msg = bq_service.sync_all_leads(leads)
        if success:
            return Response({"success": True, "synced_count": count, "detail": msg}, status=status.HTTP_200_OK)
        else:
            return Response({"success": False, "synced_count": count, "error": msg}, status=status.HTTP_400_BAD_REQUEST)
