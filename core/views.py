from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
import speech_recognition as sr
import difflib
from pydub import AudioSegment
import io
import tempfile
import os
import random
from .text_library import TEXT_LIBRARY

def index(request):
    return render(request, 'core/index.html')

def get_text(request):
    """Retorna um texto aleatório baseado na dificuldade selecionada"""
    difficulty = request.GET.get('difficulty', 'beginner')

    # Obter lista de textos para a dificuldade
    texts = TEXT_LIBRARY.get(difficulty, TEXT_LIBRARY['beginner'])

    # Selecionar um texto aleatório
    text = random.choice(texts)

    return JsonResponse({
        'status': 'success',
        'text': text,
        'difficulty': difficulty
    })

def compare_texts(original, spoken):
    original_words = original.lower().split()
    spoken_words = spoken.lower().split()
    matcher = difflib.SequenceMatcher(None, original_words, spoken_words)
    similarity = matcher.ratio()
    errors = [w for w, s in zip(original_words, spoken_words) if w != s]
    return round(similarity * 100, 2), errors

@csrf_exempt
def process_audio(request):
    if request.method == 'POST' and request.FILES.get('audio_data'):
        # Receber o texto original do frontend
        original_text = request.POST.get('original_text', '')

        recognizer = sr.Recognizer()
        audio_file = request.FILES['audio_data']

        # Criar arquivo temporário para o áudio convertido
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as temp_wav:
            temp_wav_path = temp_wav.name

        try:
            # Ler o arquivo de áudio enviado
            audio_data = audio_file.read()

            # Converter de WebM/qualquer formato para WAV usando pydub
            audio = AudioSegment.from_file(io.BytesIO(audio_data))

            # Exportar como WAV com as configurações corretas para speech_recognition
            audio = audio.set_frame_rate(16000).set_channels(1)
            audio.export(temp_wav_path, format='wav')

            # Processar o áudio com speech_recognition
            with sr.AudioFile(temp_wav_path) as source:
                audio_data_sr = recognizer.record(source)

            try:
                text = recognizer.recognize_google(audio_data_sr)
                similarity, errors = compare_texts(original_text, text)
                return JsonResponse({
                    'status': 'success',
                    'text': text,
                    'accuracy': similarity,
                    'errors': errors,
                    'original': original_text
                })
            except sr.UnknownValueError:
                return JsonResponse({'status': 'error', 'message': 'Não foi possível entender o áudio. Tente falar mais claramente.'})
            except sr.RequestError as e:
                return JsonResponse({'status': 'error', 'message': f'Erro no serviço de reconhecimento: {str(e)}'})

        except Exception as e:
            return JsonResponse({'status': 'error', 'message': f'Erro ao processar áudio: {str(e)}'})
        finally:
            # Limpar arquivo temporário
            if os.path.exists(temp_wav_path):
                os.remove(temp_wav_path)

    return JsonResponse({'status': 'error', 'message': 'Requisição inválida'})
