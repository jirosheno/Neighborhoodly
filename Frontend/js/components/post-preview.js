import { getImageUrl } from '../api/upload-api.js';
import { formatDate } from '../utils/formatters.js';
import { createElement, getPostTitle } from '../utils/helpers.js';
import { pageUrl } from '../utils/urls.js';

const PREVIEW_LENGTH = 180;

const CARD_MARKUP = `
  <article class="post post--compact">
    <small></small>
    <h3 translate="no"></h3>
    <img class="post-image" alt="Image attached to discussion" loading="lazy" hidden>
    <p translate="no"></p>
    <div class="post__footer">
      <span class="tag"></span>
      <a class="text-link">Read full post →</a>
    </div>
  </article>
`;

// A short card that links to the whole discussion.
export function createPostPreview({ id, author, neighborhood, category, body, image_url: imageUrl, created_at: createdAt }) {
  const card = createElement(CARD_MARKUP);
  const title = getPostTitle(body);
  const image = card.querySelector('img');
  const link = card.querySelector('a');

  card.querySelector('small').textContent = `@${author} · ${neighborhood} · ${formatDate(createdAt)}`;
  card.querySelector('h3').textContent = title;
  card.querySelector('p').textContent = body.length > PREVIEW_LENGTH ? `${body.slice(0, PREVIEW_LENGTH)}…` : body;
  card.querySelector('.tag').textContent = category;
  link.href = `${pageUrl('post.html')}?id=${encodeURIComponent(id)}`;
  link.setAttribute('aria-label', `Read full post: ${title}`);
  if (imageUrl) {
    image.src = getImageUrl(imageUrl);
    image.hidden = false;
  }
  return card;
}
