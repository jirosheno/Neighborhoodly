import { ApiError } from '../api/api-client.js';
import { translate } from './language.js';

// Spaces alone do not count as an answer.
export function requireText(field) {
  const minLength = Math.max(field.minLength, 1);
  const hint = minLength === 1 ? 'Write some text.' : `Write at least ${minLength} characters.`;
  field.addEventListener('input', () => {
    const isTooShort = field.value.trim().length < minLength;
    field.setCustomValidity(isTooShort && field.value ? translate(hint) : '');
  });
}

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
