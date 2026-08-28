import logging
from django.db.models.signals import post_save
from django.dispatch import receiver
from .models import Lead
from .services.bigquery import bq_service

logger = logging.getLogger(__name__)

@receiver(post_save, sender=Lead)
def sync_lead_to_bigquery_on_save(sender, instance, created, **kwargs):
    """Automatically stream created or updated lead to BigQuery in real time."""
    try:
        success, msg = bq_service.sync_lead(instance)
        if not success:
            logger.info(f"BigQuery auto-sync notice for lead {instance.id}: {msg}")
    except Exception as e:
        logger.warning(f"Failed to auto-sync lead {instance.id} to BigQuery: {e}")
