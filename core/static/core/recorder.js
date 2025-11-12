let mediaRecorder;
let audioChunks = [];
let isRecording = false;
let stream = null;

// Carregar texto ao iniciar a página
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM carregado, iniciando loadText()');
    loadText();
});

// Função para carregar texto baseado na dificuldade
function loadText() {
    const difficulty = document.getElementById("difficulty").value;
    console.log('Carregando texto para dificuldade:', difficulty);

    fetch(`/get_text/?difficulty=${difficulty}`)
        .then(response => {
            console.log('Resposta recebida:', response);
            return response.json();
        })
        .then(data => {
            console.log('Dados recebidos:', data);
            if (data.status === "success") {
                document.getElementById("text-to-read").innerText = data.text;
                console.log('Texto atualizado com sucesso');
            } else {
                console.error('Status não é success:', data);
            }
        })
        .catch(error => {
            console.error('Erro ao carregar texto:', error);
            document.getElementById("text-to-read").innerText = "Erro ao carregar texto.";
        });
}

// Função para gerar novo texto (mesma que loadText)
function generateNewText() {
    // Limpar resultados anteriores
    document.getElementById("result").innerHTML = "";
    updateStatus("");

    // Carregar novo texto
    loadText();
}

// Função para ativar/desativar o microfone
function toggleRecording() {
    if (!isRecording) {
        startRecording();
    } else {
        stopRecording();
    }
}

function startRecording() {
    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(audioStream => {
            stream = audioStream;
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.addEventListener("dataavailable", event => {
                audioChunks.push(event.data);
            });

            mediaRecorder.addEventListener("stop", () => {
                processAudio();
                // Parar todas as tracks do stream
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                    stream = null;
                }
            });

            mediaRecorder.start();
            isRecording = true;
            updateMicButton();
            updateStatus("🔴 Gravando... Fale agora!");
        })
        .catch(error => {
            console.error('Erro ao acessar microfone:', error);
            alert('Erro ao acessar o microfone. Verifique as permissões.');
        });
}

function stopRecording() {
    if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
        isRecording = false;
        updateMicButton();
        updateStatus("⏳ Processando áudio...");
    }
}

function updateMicButton() {
    const button = document.getElementById("mic-button");
    const icon = document.getElementById("mic-icon");
    const text = document.getElementById("mic-text");

    if (isRecording) {
        button.classList.add("recording");
        icon.innerText = "⏹️";
        text.innerText = "Parar Gravação";
    } else {
        button.classList.remove("recording");
        icon.innerText = "🎤";
        text.innerText = "Ativar Microfone";
    }
}

function updateStatus(message) {
    document.getElementById("recording-status").innerText = message;
}

function processAudio() {
    const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
    const formData = new FormData();
    const originalText = document.getElementById("text-to-read").innerText;

    formData.append("audio_data", audioBlob, "speech.wav");
    formData.append("original_text", originalText);

    fetch("/process_audio/", {
        method: "POST",
        body: formData,
    })
    .then(response => response.json())
    .then(data => {
        if (data.status === "success") {
            displayResults(data);
            updateStatus("✅ Análise concluída!");
        } else {
            document.getElementById("result").innerHTML =
                `<div class="error">❌ Erro: ${data.message}</div>`;
            updateStatus("");
        }
    })
    .catch(error => {
        console.error('Erro ao processar áudio:', error);
        document.getElementById("result").innerHTML =
            '<div class="error">❌ Erro ao processar áudio.</div>';
        updateStatus("");
    });
}

function displayResults(data) {
    const accuracyClass = data.accuracy >= 80 ? 'excellent' :
                         data.accuracy >= 60 ? 'good' : 'needs-improvement';

    document.getElementById("result").innerHTML = `
        <div class="result-card">
            <h3>📊 Resultados</h3>
            <div class="result-item">
                <strong>Você disse:</strong>
                <p class="spoken-text">${data.text}</p>
            </div>
            <div class="result-item">
                <strong>Texto esperado:</strong>
                <p class="expected-text">${data.original}</p>
            </div>
            <div class="result-item">
                <strong>Precisão:</strong>
                <p class="accuracy ${accuracyClass}">${data.accuracy}%</p>
            </div>
            ${data.errors.length > 0 ? `
                <div class="result-item">
                    <strong>Palavras com diferenças:</strong>
                    <p class="errors">${data.errors.join(", ")}</p>
                </div>
            ` : '<div class="result-item success">🎉 Perfeito! Nenhum erro detectado!</div>'}
        </div>
    `;
}
