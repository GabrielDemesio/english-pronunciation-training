
from django.urls import path
from .views import index, process_audio, get_text

urlpatterns = [
    path('', index, name='index'),
    path('process_audio/', process_audio, name='process_audio'),
    path('get_text/', get_text, name='get_text'),
]
