import { ApiError } from '../api/api-client.js';
import { askAssistant, getConversation } from '../api/assistant-api.js';
import { createElement } from '../utils/helpers.js';
import { iconMarkup } from '../utils/icons.js';
import { getSessionUser } from '../utils/session.js';

const CHAT_KEY = 'assistant-chat';
const GREETING_KEY = 'assistant-greeting-dismissed';
const POSITION_KEY = 'assistant-position';
// Smaller pointer moves count as a click.
const DRAG_DISTANCE = 8;

const MARKUP = `
  <aside class="assistant" aria-label="Neighborhoodly assistant">
    <div class="assistant__greeting" hidden>
      <button type="button" data-action="dismiss" aria-label="Dismiss greeting">×</button>
      Need help understanding your neighborhood? Ask about areas, local services, or reported issues.
    </div>
    <section class="assistant__chat" aria-label="Neighborhoodly AI" hidden>
      <div class="assistant__head">
        <strong>Neighborhoodly AI</strong>
        <div>
          <button class="text-button" type="button" data-action="new">New</button>
          <button class="icon-button" type="button" data-action="close" aria-label="Close">×</button>
        </div>
      </div>
      <div class="assistant__messages" aria-live="polite"></div>
      <form class="assistant__form">
        <input class="filter-input" name="question" maxlength="1000" autocomplete="off" aria-label="Ask a neighborhood question" placeholder="Ask about Ankara…" required>
        <button class="assistant__send" type="submit" aria-label="Send">${iconMarkup('arrow-up')}</button>
      </form>
    </section>
    <button class="assistant__launch" type="button" aria-expanded="false">${iconMarkup('sparkles')}<span>Ask Neighborhoodly</span></button>
  </aside>
`;
const WELCOME = 'Ask about neighborhoods, scores, or reported issues. Answers describe records currently held by this platform.';

const getEmptyChat = () => ({ isOpen: false, conversationId: null, messages: [] });

let assistant;

function read(storage, key, fallback) {
  try {
    return JSON.parse(storage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(error);
  }
}

// The button can be moved and remembers its place.
function makeMovable(button, onClick) {
  let start = null;
  let isMoved = false;

  // Keeps the button on the screen when the window is smaller than before.
  function moveTo({ left, top }) {
    button.style.left = `${Math.max(0, Math.min(left, window.innerWidth - button.offsetWidth))}px`;
    button.style.top = `${Math.max(0, Math.min(top, window.innerHeight - button.offsetHeight))}px`;
    button.style.right = 'auto';
    button.style.bottom = 'auto';
  }

  function restore() {
    const position = read(localStorage, POSITION_KEY, null);
    if (Number.isFinite(position?.left) && Number.isFinite(position?.top)) {
      moveTo(position);
    }
  }

  button.addEventListener('pointerdown', ({ clientX, clientY, pointerId }) => {
    start = { x: clientX, y: clientY, left: button.offsetLeft, top: button.offsetTop };
    isMoved = false;
    button.setPointerCapture(pointerId);
  });
  button.addEventListener('pointermove', ({ clientX, clientY }) => {
    if (!start) {
      return;
    }
    const [x, y] = [clientX - start.x, clientY - start.y];
    isMoved ||= Math.abs(x) + Math.abs(y) > DRAG_DISTANCE;
    if (isMoved) {
      moveTo({ left: start.left + x, top: start.top + y });
    }
  });
  button.addEventListener('pointerup', () => {
    start = null;
    if (isMoved) {
      save(localStorage, POSITION_KEY, { left: button.offsetLeft, top: button.offsetTop });
    }
  });
  button.addEventListener('pointercancel', () => {
    start = null;
  });
  button.addEventListener('click', () => {
    if (!isMoved) {
      onClick();
    }
    isMoved = false;
  });
  window.addEventListener('resize', restore);
  restore();
}

function createBubble({ role, text }) {
  const bubble = document.createElement('div');
  bubble.className = `bubble bubble--${role}`;
  bubble.textContent = text;
  return bubble;
}

export function createAssistant() {
  const root = createElement(MARKUP);
  const greeting = root.querySelector('.assistant__greeting');
  const chat = root.querySelector('.assistant__chat');
  const list = root.querySelector('.assistant__messages');
  const form = root.querySelector('form');
  const launchButton = root.querySelector('.assistant__launch');

  // Kept for the browser tab, so the chat stays open on the next page.
  let state = read(sessionStorage, CHAT_KEY, getEmptyChat());
  // Ignores an answer that belongs to a chat that was closed or replaced.
  let chatNumber = 0;

  function update(changes) {
    state = { ...state, ...changes };
    save(sessionStorage, CHAT_KEY, state);
  }

  // Questions are written by the user and answers come in the chosen language, so neither is translated.
  function addMessage(message) {
    const bubble = createBubble(message);
    bubble.setAttribute('translate', 'no');
    list.append(bubble);
    list.scrollTop = list.scrollHeight;
  }

  function render() {
    list.replaceChildren(createBubble({ role: 'assistant', text: WELCOME }));
    state.messages.forEach(addMessage);
  }

  function setOpen(isOpen) {
    update({ isOpen });
    chat.hidden = !isOpen;
    launchButton.setAttribute('aria-expanded', String(isOpen));
    list.scrollTop = list.scrollHeight;
  }

  function startChat(changes) {
    chatNumber += 1;
    update({ ...getEmptyChat(), isOpen: state.isOpen, ...changes });
    render();
  }

  function dismissGreeting() {
    greeting.hidden = true;
    save(localStorage, GREETING_KEY, true);
  }

  async function ask(event) {
    event.preventDefault();
    const question = form.elements.question.value.trim();
    if (!question) {
      return;
    }
    const number = chatNumber;
    const thinking = createBubble({ role: 'assistant', text: 'Thinking…' });
    form.reset();
    update({ messages: [...state.messages, { role: 'user', text: question }] });
    addMessage(state.messages.at(-1));
    list.append(thinking);
    list.scrollTop = list.scrollHeight;

    try {
      const { answer, conversation_id: conversationId } = await askAssistant(question, state.conversationId);
      if (number === chatNumber) {
        const message = { role: 'assistant', text: answer };
        update({ conversationId, messages: [...state.messages, message] });
        thinking.remove();
        addMessage(message);
        document.dispatchEvent(new CustomEvent('conversationchange'));
      }
    } catch (error) {
      console.error(error);
      thinking.textContent = error instanceof ApiError ? error.message : 'Something went wrong. Please try again later.';
      // The next question starts a new conversation.
      if (number === chatNumber) {
        update({ conversationId: null });
      }
    }
  }

  async function openSaved(id) {
    const { messages } = await getConversation(id);
    startChat({ conversationId: id, messages: messages.map(({ role, content }) => ({ role, text: content })) });
    setOpen(true);
    form.elements.question.focus();
  }

  // The chat of one user must not stay on the page for the next one.
  async function handleSessionChange() {
    try {
      if (!(await getSessionUser())) {
        startChat({ isOpen: false });
        setOpen(false);
      }
    } catch (error) {
      console.error(error);
    }
  }

  document.body.append(root);
  makeMovable(launchButton, () => {
    setOpen(chat.hidden);
    if (!chat.hidden) {
      form.elements.question.focus();
    }
  });
  root.querySelector('[data-action="dismiss"]').addEventListener('click', dismissGreeting);
  root.querySelector('[data-action="new"]').addEventListener('click', () => startChat());
  root.querySelector('[data-action="close"]').addEventListener('click', () => {
    setOpen(false);
    launchButton.focus();
  });
  form.addEventListener('submit', ask);
  document.addEventListener('sessionchange', handleSessionChange);

  greeting.hidden = read(localStorage, GREETING_KEY, false);
  render();
  setOpen(state.isOpen);
  assistant = { openSaved };
}

// Shows a saved conversation in the chat window.
export function openConversation(id) {
  return assistant.openSaved(id);
}
