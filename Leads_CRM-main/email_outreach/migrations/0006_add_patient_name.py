from django.db import migrations, models

class Migration(migrations.Migration):

    dependencies = [
        ('email_outreach', '0005_rename_email_outre_client__c54c34_idx_email_outre_client__6c10e2_idx_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='reminderqueue',
            name='patient_name',
            field=models.CharField(default='Patient', help_text='Patient name for template substitution', max_length=255),
        ),
    ]
