from django.db import migrations, models

class Migration(migrations.Migration):
    dependencies = [
        ('email_outreach', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='clientsmtpconfig',
            name='from_address',
            field=models.EmailField(default='noreply@example.com', help_text='The email address to send from', max_length=254),
            preserve_default=False,
        ),
    ]
