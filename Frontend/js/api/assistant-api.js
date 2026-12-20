import { getLanguage } from '../utils/language.js';
import { apiClient, ApiError } from './api-client.js';
import { getMockUser, requireMockUser } from './auth-api.js';
import { answerMockQuestion } from './mock-assistant.js';
import { readMock, writeMock } from './mock-store.js';

const MAX_TITLE_LENGTH = 120;

const getMockConversations = () => readMock('conversations', []);

function findMockConversation(id, username) {
  const conversation = getMockConversations().find((item) => item.id === id && item.username === username);
  if (!conversation) {
    throw new ApiError('Conversation not found.', 404);
  }
  return conversation;
}

// Conversations are only saved for signed-in users.
function askMockAssistant({ question, conversation_id, language }) {
  const answer = answerMockQuestion(question);
  const user = getMockUser();
  if (!user) {
    return { answer: answer[language], conversation_id: null };
  }
  const saved = getMockConversations();
  const conversation = conversation_id
    ? findMockConversation(conversation_id, user.username)
    : { id: saved.length + 1, username: user.username, title: question.slice(0, MAX_TITLE_LENGTH), messages: [] };
  const messages = [...conversation.messages, { role: 'user', content: question }, { role: 'assistant', content: answer }];
  // The last used conversation comes first.
  writeMock('conversations', [{ ...conversation, messages }, ...saved.filter(({ id }) => id !== conversation.id)]);
  return { answer: answer[language], conversation_id: conversation.id };
}

function getMockConversation(id, language) {
  const { title, messages } = findMockConversation(id, requireMockUser().username);
  return {
    id,
    title,
    messages: messages.map(({ role, content }) => ({ role, content: role === 'assistant' ? content[language] : content })),
  };
}

// conversationId continues a saved conversation, or is null. The answer comes in the chosen language.
export function askAssistant(question, conversationId) {
  return apiClient.post('/assistant', {
    body: { question, conversation_id: conversationId, language: getLanguage() },
    mock: askMockAssistant,
  });
}

// The signed-in user's saved conversations, last used first.
export function getConversations() {
  return apiClient.get('/assistant/conversations', {
    mock: () => {
      const { username } = requireMockUser();
      return getMockConversations()
        .filter((conversation) => conversation.username === username)
        .map(({ id, title }) => ({ id, title }));
    },
  });
}

export function getConversation(id) {
  const language = getLanguage();
  return apiClient.get(`/assistant/conversations/${encodeURIComponent(id)}?language=${language}`, {
    mock: () => getMockConversation(id, language),
  });
}
