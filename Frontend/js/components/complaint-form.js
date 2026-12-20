import { submitComplaint } from '../api/complaint-api.js';
import { handleSubmit } from '../utils/forms.js';
import { getSessionUser } from '../utils/session.js';
import { openAccountDialog } from './account.js';
import { createLocationPicker } from './location-picker.js';
import { showToast } from './toast.js';

const COORDINATE_DECIMALS = 6;

function findNearest(neighborhoods, lat, lon) {
  // One degree of longitude is shorter than one degree of latitude in Ankara.
  const lonScale = Math.cos((lat * Math.PI) / 180);
  const distanceTo = (area) => Math.hypot(area.lat - lat, (area.lon - lon) * lonScale);
  return [...neighborhoods].sort((a, b) => distanceTo(a) - distanceTo(b))[0];
}

// onSubmitted runs after a report is saved.
export function createComplaintForm(root, onSubmitted) {
  const form = root.querySelector('form');
  const message = form.querySelector('[role="status"]');
  const { neighborhood_id: neighborhoodSelect, lat: latInput, lon: lonInput } = form.elements;
  const picker = createLocationPicker(root.querySelector('.map'), handlePick);

  let neighborhoods = [];

  function handlePick(lat, lon) {
    latInput.value = lat.toFixed(COORDINATE_DECIMALS);
    lonInput.value = lon.toFixed(COORDINATE_DECIMALS);
    const nearest = findNearest(neighborhoods, lat, lon);
    if (nearest) {
      neighborhoodSelect.value = nearest.id;
    }
    message.textContent = 'Location selected from the map. You can adjust the coordinates in the form.';
  }

  function handleCoordinateChange() {
    if (latInput.value && lonInput.value && latInput.validity.valid && lonInput.validity.valid) {
      picker.setLocation(latInput.valueAsNumber, lonInput.valueAsNumber);
    } else {
      picker.clear();
    }
  }

  function showSelectedArea() {
    const area = neighborhoods.find(({ id }) => String(id) === neighborhoodSelect.value);
    if (area) {
      picker.showArea(area.lat, area.lon);
    }
  }

  function setNeighborhoods(items) {
    neighborhoods = items;
    neighborhoodSelect.replaceChildren(
      ...items.map(({ id, name, district }) => new Option(`${name} · ${district}`, id)),
    );
    neighborhoodSelect.disabled = false;
    showSelectedArea();
  }

  // The form keeps its values, so the report can be sent right after signing in.
  function askToSignIn() {
    openAccountDialog('Sign in or create an account to submit a report.');
  }

  handleSubmit(form, message, async ({ neighborhood_id: neighborhoodId, category, title, description, lat, lon }) => {
    if (!(await getSessionUser())) {
      askToSignIn();
      return;
    }

    let complaint;
    try {
      complaint = await submitComplaint({
        neighborhood_id: Number(neighborhoodId),
        category,
        title: title.trim(),
        description: description.trim(),
        lat: Number(lat),
        lon: Number(lon),
      });
    } catch (error) {
      if (error.status === 401) {
        askToSignIn();
        return;
      }
      throw error;
    }

    form.reset();
    picker.clear();
    showSelectedArea();
    message.textContent = 'Report submitted. It is visible to you and authorized reviewers.';
    showToast('Report submitted.');
    onSubmitted(complaint);
  });

  // Spaces alone do not count as a title or a description.
  ['title', 'description'].forEach((name) => {
    const field = form.elements[name];
    field.addEventListener('input', () => {
      const isTooShort = field.value.trim().length < field.minLength;
      field.setCustomValidity(isTooShort && field.value ? `Write at least ${field.minLength} characters.` : '');
    });
  });
  [latInput, lonInput].forEach((input) => input.addEventListener('change', handleCoordinateChange));
  neighborhoodSelect.addEventListener('change', showSelectedArea);

  return { setNeighborhoods };
}
