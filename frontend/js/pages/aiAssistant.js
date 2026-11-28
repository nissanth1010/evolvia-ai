import { apiRequest } from '../api.js';
import { loadProfile, loadSubjects } from '../referenceData.js';
import { getLanguagePreference } from '../i18n.js';
import { escapeHtml, refreshIcons, showToast } from '../ui.js';

let chatHistory = [];

const SUGGESTED_PROMPTS = [
  'Explain Newton’s Second Law in simple words with an everyday example.',
  'Review my recorded marks and suggest which subjects need revision first.',
  'Create a 7-day revision strategy for my upcoming exams.',
  'தமிழில் ஒளிச்சேர்க்கை (Photosynthesis) பற்றி எளிமையாக விளக்குங்கள்.'
];

export async function renderAssistantPage(container) {
  let subjects = [];
  let lang = getLanguagePreference();
  try {
    const profile = await loadProfile();
    if (profile?.preferred_language) lang = profile.preferred_language;
    subjects = await loadSubjects({
      boardId: profile?.board_id || null,
      classNumber: profile?.current_class || null
    });
  } catch {
    // Non-blocking: chat can still work even if subjects fail to load
  }

  container.innerHTML = `
    <div class="card chat-layout">
      <div class="card-header" style="margin-bottom: 8px;">
        <div>
          <h2 class="card-title">EVOLVIA AI Personal Learning Assistant</h2>
          <p class="card-subtitle">Grounded in your real academic records &middot; Supports English &amp; Tamil</p>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <select id="ai-subject-select" class="select" style="width: auto; min-width: 150px;" aria-label="Subject focus">
            <option value="">All Subjects</option>
            ${subjects.map((s) => `<option value="${escapeHtml(s.name_en)}">${escapeHtml(s.name_en)}</option>`).join('')}
          </select>
          <select id="ai-lang-select" class="select" style="width: auto;" aria-label="Response language">
            <option value="English" ${lang === 'English' ? 'selected' : ''}>English</option>
            <option value="Tamil" ${lang === 'Tamil' ? 'selected' : ''}>Tamil (தமிழ்)</option>
          </select>
          <button type="button" class="btn btn-secondary btn-sm" id="ai-clear-btn">
            <i data-lucide="rotate-ccw"></i> Clear
          </button>
        </div>
      </div>

      <div id="ai-suggestions" style="display: flex; gap: 8px; flex-wrap: wrap; padding-bottom: 10px; border-bottom: 1px solid var(--border);">
        ${SUGGESTED_PROMPTS.map(
          (p) => `<button type="button" class="pill ai-prompt-pill">${escapeHtml(p)}</button>`
        ).join('')}
      </div>

      <div id="ai-chat-messages" class="chat-messages"></div>

      <form id="ai-chat-form" class="chat-composer">
        <div style="display: flex; gap: 10px;">
          <textarea id="ai-chat-input" class="textarea" style="min-height: 52px; max-height: 140px;" placeholder="Ask a concept question, request revision advice, or analyze your recorded performance..." required></textarea>
          <button type="submit" id="ai-send-btn" class="btn btn-primary" style="align-self: flex-end;">
            <i data-lucide="send"></i> Send
          </button>
        </div>
      </form>
    </div>
  `;

  refreshIcons();
  renderMessages();

  function renderMessages(isLoading = false) {
    const box = document.getElementById('ai-chat-messages');
    if (!box) return;

    if (!chatHistory.length && !isLoading) {
      box.innerHTML = `
        <div class="chat-bubble assistant">
          Hello! I am EVOLVIA AI. Ask me to explain any school topic in English or Tamil, help plan your revision, or analyze your recorded academic marks.
        </div>
      `;
      return;
    }

    box.innerHTML = chatHistory
      .map(
        (m) => `<div class="chat-bubble ${m.role === 'user' ? 'user' : 'assistant'}">${escapeHtml(m.text)}</div>`
      )
      .join('');

    if (isLoading) {
      box.innerHTML += `<div class="chat-bubble assistant" style="color: var(--text-secondary);">Thinking...</div>`;
    }

    box.scrollTop = box.scrollHeight;
  }

  async function sendMessage(text) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const sendBtn = document.getElementById('ai-send-btn');
    const input = document.getElementById('ai-chat-input');
    const subjectName = document.getElementById('ai-subject-select').value || null;
    const language = document.getElementById('ai-lang-select').value;

    chatHistory.push({ role: 'user', text: trimmed });
    input.value = '';
    sendBtn.disabled = true;
    renderMessages(true);

    try {
      const res = await apiRequest('/ai/chat', {
        method: 'POST',
        body: {
          message: trimmed,
          subject_name: subjectName,
          language,
          history: chatHistory.slice(0, -1)
        }
      });
      chatHistory.push({ role: 'model', text: res.reply });
      renderMessages(false);
    } catch (err) {
      chatHistory.pop();
      renderMessages(false);
      showToast(err.message, 'error');
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  }

  document.getElementById('ai-chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(document.getElementById('ai-chat-input').value);
  });

  document.querySelectorAll('.ai-prompt-pill').forEach((pill) => {
    pill.addEventListener('click', () => sendMessage(pill.textContent));
  });

  document.getElementById('ai-clear-btn')?.addEventListener('click', () => {
    chatHistory = [];
    renderMessages(false);
  });
}
