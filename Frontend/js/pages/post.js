import { ApiError } from '../api/api-client.js';
import { addComment, deleteComment, deletePost, getPost, toggleLike } from '../api/community-api.js';
import { getImageUrl } from '../api/upload-api.js';
import { runSignedIn } from '../components/account.js';
import { showToast } from '../components/toast.js';
import { handleSubmit, requireText } from '../utils/forms.js';
import { formatDate } from '../utils/formatters.js';
import { getPostTitle } from '../utils/helpers.js';
import { translate } from '../utils/language.js';
import { getSessionUser } from '../utils/session.js';

const SIGN_IN_TEXT = 'Sign in or create an account to join the discussion.';

const statusElement = document.getElementById('post-status');
const content = document.getElementById('post-content');
const fields = Object.fromEntries(
  [...content.querySelectorAll('[data-field]')].map((element) => [element.dataset.field, element]),
);
const likeButton = document.getElementById('like-button');
const removeButton = document.getElementById('remove-post');
const commentList = document.getElementById('comment-list');
const commentTemplate = document.getElementById('comment-template');
const commentForm = document.getElementById('comment-form');
const commentInput = commentForm.elements.body;
const replyNote = document.getElementById('reply-note');

const postId = new URLSearchParams(window.location.search).get('id');

let post;
let isAdmin = false;
// The comment that the form answers, or null.
let replyTarget = null;
let isLiking = false;

function showStatus(message, { isError = false } = {}) {
  statusElement.textContent = message;
  statusElement.classList.toggle('status--error', isError);
  statusElement.hidden = false;
  content.hidden = true;
}

function showError(error) {
  console.error(error);
  showToast(error instanceof ApiError ? error.message : 'Something went wrong. Please try again later.');
}

function setReplyTarget(comment) {
  replyTarget = comment;
  replyNote.hidden = !comment;
  replyNote.querySelector('span').textContent = comment ? `Replying to @${comment.author}` : '';
}

function createComment(comment) {
  const { id, author, body, parent_id: parentId } = comment;
  const item = commentTemplate.content.firstElementChild.cloneNode(true);
  const answered = post.comments.find((other) => other.id === parentId);
  const replyButton = item.querySelector('[data-action="reply"]');
  const removeCommentButton = item.querySelector('[data-action="remove"]');

  item.querySelector('b').textContent = `@${author}`;
  item.querySelector('.comment__target').textContent = answered ? `to @${answered.author}` : '';
  item.querySelector('.comment__body').textContent = body;
  replyButton.setAttribute('aria-label', `Reply to @${author}`);
  replyButton.addEventListener('click', () => {
    setReplyTarget(comment);
    commentInput.focus();
  });
  removeCommentButton.hidden = !isAdmin;
  removeCommentButton.setAttribute('aria-label', `Remove the comment by @${author}`);
  removeCommentButton.addEventListener('click', () => removeComment(id));
  return item;
}

function render() {
  const { author, neighborhood, district, category, body, image_url: imageUrl, created_at: createdAt, likes, comments } = post;
  const title = getPostTitle(body);

  document.title = `${title} · Neighborhoodly`;
  fields.topic.textContent = `${neighborhood} · ${category}`;
  fields.title.textContent = title;
  fields.details.textContent = `${neighborhood} · ${district} · ${category} · @${author} · ${formatDate(createdAt)}`;
  fields.body.textContent = body;
  fields.image.hidden = !imageUrl;
  if (imageUrl) {
    fields.image.src = getImageUrl(imageUrl);
  }
  likeButton.querySelector('span').textContent = likes;
  likeButton.setAttribute('aria-label', `Like, ${likes} so far`);
  fields.commentCount.textContent = `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`;
  removeButton.hidden = !isAdmin;
  commentList.replaceChildren(...comments.map(createComment));

  statusElement.hidden = true;
  content.hidden = false;
}

async function refresh() {
  post = await getPost(postId);
  render();
}

async function load() {
  try {
    await refresh();
  } catch (error) {
    console.error(error);
    // 422 means that the id in the address is not a number.
    const isMissing = error instanceof ApiError && [404, 422].includes(error.status);
    showStatus(
      isMissing ? 'We could not find this discussion.' : 'Could not load the discussion. Please try again later.',
      { isError: true },
    );
  }
}

// Only administrators can remove discussions and comments.
async function updateRole() {
  try {
    isAdmin = (await getSessionUser())?.role === 'admin';
  } catch (error) {
    console.error(error);
    isAdmin = false;
  }
  if (!content.hidden) {
    render();
  }
}

async function handleLike() {
  if (isLiking) {
    return;
  }
  isLiking = true;
  try {
    await runSignedIn(SIGN_IN_TEXT, async () => {
      await toggleLike(post.id);
      await refresh();
    });
  } catch (error) {
    showError(error);
  }
  isLiking = false;
}

async function removePost() {
  if (!window.confirm(translate('Remove this discussion and its comments?'))) {
    return;
  }
  try {
    await deletePost(post.id);
    showStatus('Discussion removed.');
  } catch (error) {
    showError(error);
  }
}

async function removeComment(id) {
  if (!window.confirm(translate('Remove this comment and its replies?'))) {
    return;
  }
  try {
    await deleteComment(id);
    showToast('Comment removed.');
    await refresh();
    if (!post.comments.some((comment) => comment.id === replyTarget?.id)) {
      setReplyTarget(null);
    }
  } catch (error) {
    showError(error);
  }
}

likeButton.addEventListener('click', handleLike);
removeButton.addEventListener('click', removePost);
replyNote.querySelector('button').addEventListener('click', () => {
  setReplyTarget(null);
  commentInput.focus();
});
requireText(commentInput);
handleSubmit(commentForm, document.getElementById('comment-message'), ({ body }) =>
  runSignedIn(SIGN_IN_TEXT, async () => {
    await addComment(post.id, body.trim(), replyTarget?.id ?? null);
    commentForm.reset();
    setReplyTarget(null);
    await refresh();
  }),
);
document.addEventListener('sessionchange', updateRole);

if (postId) {
  load();
  updateRole();
} else {
  showStatus('We could not find this discussion.', { isError: true });
}
