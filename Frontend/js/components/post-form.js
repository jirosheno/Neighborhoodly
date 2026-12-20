import { createPost } from '../api/community-api.js';
import { uploadImage } from '../api/upload-api.js';
import { handleSubmit, requireText } from '../utils/forms.js';
import { runSignedIn } from './account.js';
import { showToast } from './toast.js';

// onPosted runs after a discussion is saved.
export function createPostForm(form, onPosted) {
  const message = form.querySelector('[role="status"]');
  const neighborhoodSelect = form.elements.neighborhood_id;

  function setNeighborhoods(neighborhoods) {
    neighborhoodSelect.replaceChildren(
      ...neighborhoods.map(({ id, name, district }) => new Option(`${name} · ${district}`, id)),
    );
    neighborhoodSelect.disabled = false;
  }

  requireText(form.elements.body);
  // The form keeps its values, so the discussion can be posted right after signing in.
  handleSubmit(form, message, ({ neighborhood_id: neighborhoodId, category, body, image }) =>
    runSignedIn('Sign in or create an account to start a discussion.', async () => {
      // The browser sends an empty file when no image is chosen.
      const imageUrl = image.size > 0 ? (await uploadImage(image, 'post')).url : null;
      await createPost({ neighborhood_id: Number(neighborhoodId), category, body: body.trim(), image_url: imageUrl });
      form.reset();
      showToast('Your discussion is posted.');
      onPosted();
    }),
  );

  return { setNeighborhoods };
}
