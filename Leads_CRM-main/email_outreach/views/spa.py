import os
import mimetypes
from django.conf import settings
from django.http import FileResponse, HttpResponse

def index_view(request):
    dist_index = os.path.join(settings.BASE_DIR, 'frontend', 'dist', 'index.html')
    if os.path.exists(dist_index):
        return FileResponse(open(dist_index, 'rb'), content_type='text/html')
    return HttpResponse("DPC Lead CRM API Backend is running.", status=200)

def assets_view(request, path=''):
    clean_path = path.lstrip('/')
    if clean_path.startswith('assets/'):
        clean_path = clean_path[7:]

    asset_file = os.path.join(settings.BASE_DIR, 'frontend', 'dist', 'assets', clean_path)
    if not os.path.exists(asset_file):
        asset_file = os.path.join(settings.BASE_DIR, 'frontend', 'dist', clean_path)

    if os.path.exists(asset_file) and os.path.isfile(asset_file):
        ct, _ = mimetypes.guess_type(asset_file)
        if asset_file.endswith('.js'):
            ct = 'application/javascript'
        elif asset_file.endswith('.css'):
            ct = 'text/css'
        return FileResponse(open(asset_file, 'rb'), content_type=ct or 'application/octet-stream')
    return HttpResponse("Asset Not Found", status=404)
