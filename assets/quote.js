const form = document.querySelector('#inquiry');
const status = document.querySelector('#quote-status');
const button = form.querySelector('button[type="submit"]');
const serviceInputs = [...form.querySelectorAll('[name="services"]')];
let previousPayload;
let requestId;

for (const input of serviceInputs) {
  input.addEventListener('change', () => serviceInputs[0].setCustomValidity(''));
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  const data = new FormData(form);
  const services = data.getAll('services');
  if (!services.length) {
    serviceInputs[0].setCustomValidity(form.dataset.service);
    serviceInputs[0].reportValidity();
    return;
  }

  const payload = {
    ...Object.fromEntries(data),
    services,
    consent: data.has('consent'),
    locale: document.documentElement.lang,
  };
  const serialized = JSON.stringify(payload);
  if (serialized !== previousPayload) {
    requestId = crypto.randomUUID();
    previousPayload = serialized;
  }

  button.disabled = true;
  status.hidden = true;
  let message = form.dataset.error;
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, requestId }),
    });
    if (response.status === 429) {
      message = form.dataset.rate;
    } else if (response.ok && (await response.json()).code === 'submitted') {
      message = form.dataset.success;
      form.reset();
      previousPayload = undefined;
    }
  } catch {
    // Keep the form values and request ID available for a retry.
  } finally {
    status.textContent = message;
    status.hidden = false;
    button.disabled = false;
  }
});
