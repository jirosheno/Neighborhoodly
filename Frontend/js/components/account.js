import { ApiError } from '../api/api-client.js';
import { DEMO_NOTES, register } from '../api/auth-api.js';
import { handleSubmit } from '../utils/forms.js';
import { createElement } from '../utils/helpers.js';
import { iconMarkup } from '../utils/icons.js';
import { translate } from '../utils/language.js';
import { getSessionUser, signIn, signOut } from '../utils/session.js';
import { RULES_URL } from '../utils/urls.js';
import { showToast } from './toast.js';

const DIALOG_MARKUP = `
  <dialog class="dialog account-dialog" aria-label="Account">
    <button class="icon-button account-dialog__close" type="button" aria-label="Close">×</button>

    <div data-panel="login">
      <p class="eyebrow">WELCOME BACK</p>
      <h2>Sign in</h2>
      <form class="form">
        <label>Username or email<input name="username" required autocomplete="username"></label>
        <label>Password<input name="password" type="password" required autocomplete="current-password"></label>
        <button class="button" type="submit">Sign in</button>
      </form>
      <button class="text-button" type="button" data-show="register">Create an account</button>
    </div>

    <div data-panel="register" hidden>
      <p class="eyebrow">JOIN YOUR NEIGHBORHOOD</p>
      <h2>Create account</h2>
      <form class="form">
        <label>Full name<input name="name" required maxlength="100" autocomplete="name"></label>
        <label>Email<input name="email" type="email" required autocomplete="email"></label>
        <label>Username<input name="username" required minlength="3" maxlength="60" autocomplete="username"></label>
        <label>Password<input name="password" type="password" required minlength="10" autocomplete="new-password"></label>
        <label>Confirm password<input name="confirm" type="password" required minlength="10" autocomplete="new-password"></label>
        <label class="form__check">
          <input name="agree" type="checkbox" required>
          <span>I have read and agree to the <a href="${RULES_URL}" target="_blank" rel="noopener">Community Rules PDF</a>.</span>
        </label>
        <button class="button" type="submit">Register</button>
      </form>
      <button class="text-button" type="button" data-show="login">Back to sign in</button>
    </div>

    <p class="caption" data-message role="status"></p>
    <p class="caption" data-demo-note></p>
  </dialog>
`;

const BUTTON_MARKUP = `
  <button class="pill account-button" type="button" disabled>
    ${iconMarkup('user')}
    <span>Sign in</span>
  </button>
`;

let accountDialog;

function createAccountDialog() {
  const dialog = createElement(DIALOG_MARKUP);
  const message = dialog.querySelector('[data-message]');
  const demoNote = dialog.querySelector('[data-demo-note]');
  const panels = [...dialog.querySelectorAll('[data-panel]')];
  const [loginForm, registerForm] = dialog.querySelectorAll('form');

  function showPanel(name) {
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== name;
    });
    message.textContent = '';
    demoNote.textContent = DEMO_NOTES[name];
  }

  function open(text = '') {
    showPanel('login');
    message.textContent = text;
    dialog.showModal();
    loginForm.elements.username.focus();
  }

  dialog.querySelectorAll('[data-show]').forEach((button) => {
    button.addEventListener('click', () => showPanel(button.dataset.show));
  });
  dialog.querySelector('.account-dialog__close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    loginForm.reset();
    registerForm.reset();
  });

  handleSubmit(loginForm, message, async (credentials) => {
    await signIn(credentials);
    dialog.close();
    showToast('You are signed in.');
  });

  handleSubmit(registerForm, message, async ({ confirm, agree, ...account }) => {
    if (account.password !== confirm) {
      message.textContent = 'Passwords do not match.';
      return;
    }
    await register({ ...account, agree: Boolean(agree) });
    registerForm.reset();
    showPanel('login');
    loginForm.elements.username.value = account.username;
    message.textContent = 'Account created. Sign in to continue.';
  });

  document.body.append(dialog);
  return { open };
}

// The text explains why an account is needed, for example "Sign in to view notifications."
export function openAccountDialog(text) {
  accountDialog ??= createAccountDialog();
  accountDialog.open(text);
}

// Runs the action, or opens the account dialog when nobody is signed in any more.
export async function runSignedIn(text, action) {
  if (!(await getSessionUser())) {
    openAccountDialog(text);
    return;
  }
  try {
    await action();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      throw error;
    }
    openAccountDialog(text);
  }
}

// Opens the account dialog, or signs out when somebody is signed in.
export function createAccountButton() {
  const button = createElement(BUTTON_MARKUP);
  let user = null;

  async function render() {
    try {
      user = await getSessionUser();
    } catch (error) {
      console.error(error);
      user = null;
    }
    const label = user ? `Signed in as ${user.username}. Sign out` : 'Sign in';
    button.querySelector('span').textContent = user ? user.username : 'Sign in';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.classList.toggle('is-signed-in', Boolean(user));
    button.disabled = false;
  }

  async function confirmSignOut() {
    if (!window.confirm(translate(`Signed in as ${user.username}. Sign out?`))) {
      return;
    }
    try {
      await signOut();
      showToast('You are signed out.');
    } catch (error) {
      console.error(error);
      showToast('Could not sign out. Please try again later.');
    }
  }

  button.addEventListener('click', () => (user ? confirmSignOut() : openAccountDialog()));
  document.addEventListener('sessionchange', render);
  render();
  return button;
}
