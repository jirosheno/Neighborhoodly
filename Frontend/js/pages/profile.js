import { ApiError } from '../api/api-client.js';
import { getConversations } from '../api/assistant-api.js';
import { getActivity, updateProfile } from '../api/profile-api.js';
import { getImageUrl, uploadImage } from '../api/upload-api.js';
import { openAccountDialog } from '../components/account.js';
import { openConversation } from '../components/assistant.js';
import { showToast } from '../components/toast.js';
import { handleSubmit, requireText } from '../utils/forms.js';
import { createCaption } from '../utils/helpers.js';
import { getSessionUser } from '../utils/session.js';

const SIGN_IN_TEXT = 'Sign in to open your profile.';

const statusElement = document.getElementById('profile-status');
const content = document.getElementById('profile-content');
const form = document.getElementById('profile-form');
const message = form.querySelector('[role="status"]');
const avatar = document.getElementById('avatar');
const avatarInput = document.getElementById('avatar-file');
const postList = document.getElementById('activity-posts');
const commentList = document.getElementById('activity-comments');
const conversationList = document.getElementById('conversation-list');

// Ignores a response that belongs to the previous user.
let latestRequestId = 0;

function showStatus(text, { isError = false } = {}) {
  statusElement.textContent = text;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  content.hidden = true;
}

function showAvatar(url) {
  avatar.hidden = !url;
  if (url) {
    avatar.src = getImageUrl(url);
  }
}

function renderProfile({ name, bio, public: isPublic, avatar_url: avatarUrl }) {
  form.elements.name.value = name;
  form.elements.bio.value = bio;
  form.elements.public.checked = isPublic;
  message.textContent = '';
  avatarInput.value = '';
  showAvatar(avatarUrl);
  statusElement.hidden = true;
  content.hidden = false;
}

function renderList(list, items, emptyText) {
  const rows = items.map(({ body }) => {
    const row = document.createElement('p');
    row.textContent = body;
    row.setAttribute('translate', 'no');
    return row;
  });
  list.replaceChildren(...(rows.length > 0 ? rows : [createCaption(emptyText)]));
}

async function loadActivity(requestId) {
  try {
    const { posts, comments } = await getActivity();
    if (requestId === latestRequestId) {
      renderList(postList, posts, 'No posts yet.');
      renderList(commentList, comments, 'No comments yet.');
    }
  } catch (error) {
    console.error(error);
    if (requestId === latestRequestId) {
      [postList, commentList].forEach((list) => {
        list.replaceChildren(createCaption('Could not load your activity. Please try again later.'));
      });
    }
  }
}

function createConversationButton({ id, title }) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'conversation-button';
  button.textContent = title;
  button.setAttribute('translate', 'no');
  button.addEventListener('click', async () => {
    try {
      await openConversation(id);
    } catch (error) {
      console.error(error);
      showToast(error instanceof ApiError ? error.message : 'Something went wrong. Please try again later.');
    }
  });
  return button;
}

async function loadConversations(requestId) {
  try {
    const conversations = await getConversations();
    if (requestId === latestRequestId) {
      conversationList.replaceChildren(
        ...(conversations.length > 0
          ? conversations.map(createConversationButton)
          : [createCaption('Your conversations will appear here.')]),
      );
    }
  } catch (error) {
    console.error(error);
    if (requestId === latestRequestId) {
      conversationList.replaceChildren(createCaption('Could not load your conversations. Please try again later.'));
    }
  }
}

async function load({ askToSignIn = false } = {}) {
  const requestId = ++latestRequestId;
  showStatus('Loading your profile…');
  postList.replaceChildren();
  commentList.replaceChildren();
  conversationList.replaceChildren();
  try {
    const user = await getSessionUser();
    if (requestId !== latestRequestId) {
      return;
    }
    if (user) {
      renderProfile(user);
      await Promise.all([loadActivity(requestId), loadConversations(requestId)]);
      return;
    }
    showStatus(SIGN_IN_TEXT);
    if (askToSignIn) {
      openAccountDialog(SIGN_IN_TEXT);
    }
  } catch (error) {
    console.error(error);
    if (requestId === latestRequestId) {
      showStatus('Could not load your profile. Please try again later.', { isError: true });
    }
  }
}

// The picture is saved as soon as it is chosen.
async function handleAvatarChange() {
  const [file] = avatarInput.files;
  if (!file) {
    return;
  }
  avatarInput.disabled = true;
  try {
    const { url } = await uploadImage(file, 'avatar');
    showAvatar(url);
    showToast('Profile picture updated.');
  } catch (error) {
    console.error(error);
    avatarInput.value = '';
    showToast(error instanceof ApiError ? error.message : 'Image upload failed.');
  }
  avatarInput.disabled = false;
}

requireText(form.elements.name);
handleSubmit(form, message, async ({ name, bio, public: isPublic }) => {
  await updateProfile({ name: name.trim(), bio: bio.trim(), isPublic: Boolean(isPublic) });
  showToast('Profile saved.');
});
avatarInput.addEventListener('change', handleAvatarChange);
document.addEventListener('sessionchange', () => load());
// A question in the chat adds a conversation to the list.
document.addEventListener('conversationchange', () => {
  if (!content.hidden) {
    loadConversations(latestRequestId);
  }
});

load({ askToSignIn: true });
