from django.urls import path, include, re_path
from email_outreach.views import index_view, assets_view

urlpatterns = [
    re_path(r'^assets/(?P<path>.*)$', assets_view, name='assets_serve'),
    path('favicon.ico', assets_view, {'path': 'favicon.ico'}),
    path('', include('email_outreach.urls', namespace='email_outreach')),
    path('', index_view, name='index_root'),
]
