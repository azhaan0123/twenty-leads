from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ('email_outreach', '0007_add_patient_preference_and_clinic_tasks'),
    ]

    operations = [
        migrations.AddField(
            model_name='emailsendlog',
            name='interval_day',
            field=models.IntegerField(blank=True, help_text='The interval day of this reminder', null=True),
        ),
        migrations.RemoveConstraint(
            model_name='emailsendlog',
            name='unique_success_send_log',
        ),
        migrations.AddConstraint(
            model_name='emailsendlog',
            constraint=models.UniqueConstraint(
                condition=models.Q(status='SUCCESS'),
                fields=['client_id', 'patient_reference_id', 'reminder_type', 'target_event_date', 'interval_day'],
                name='unique_success_send_log'
            ),
        ),
    ]
