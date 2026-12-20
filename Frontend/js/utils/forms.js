import { ApiError } from '../api/api-client.js';

// Runs the action with the form values, blocks a second click meanwhile and shows errors in the message element.
export function handleSubmit(form, message, action) {
  const button = form.querySelector('[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    button.disabled = true;
    message.textContent = '';
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      console.error(error);
      message.textContent =
        error instanceof ApiError ? error.message : 'Something went wrong. Please try again later.';
    } finally {
      button.disabled = false;
    }
  });
}
