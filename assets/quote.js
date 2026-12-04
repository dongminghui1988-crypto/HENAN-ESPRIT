const form = document.querySelector('#inquiry');
const status = document.querySelector('#quote-status');
const button = form.querySelector('button[type="submit"]');
const serviceInputs = [...form.querySelectorAll('[name="services"]')];
const categorySelect=form.querySelector('[name="productCategory"]');
const categoryId=new URLSearchParams(location.search).get('category');
if(categorySelect){const option=[...categorySelect.options].find(o=>o.dataset.id===categoryId);if(option)categorySelect.value=option.value;const product=form.querySelector('[name="product"]');if(option&&!product.value)product.value=option.textContent;categorySelect.addEventListener('change',()=>{product.value=categorySelect.selectedOptions[0].textContent;});}
let previousPayload;
if(categorySelect)fetch('/api/catalog?locale='+encodeURIComponent(document.documentElement.lang)).then(r=>r.ok?r.json():{active:false}).then(({items,active})=>{
  if(!active||!Array.isArray(items))return;
  const previous=categorySelect.value;
  categorySelect.replaceChildren(categorySelect.options[0]);
  for(const item of items){const option=document.createElement('option');option.value=item.title;option.dataset.id=item.id;option.textContent=item.title;categorySelect.append(option);}
  const selected=[...categorySelect.options].find(o=>o.dataset.id===categoryId||o.value===previous);
  if(selected){categorySelect.value=selected.value;const product=form.querySelector('[name="product"]');if(!product.value)product.value=selected.textContent;}
}).catch(()=>{});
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
  if(categorySelect)payload.notes=('Product category: '+categorySelect.value+'\n\n'+(payload.notes||'')).slice(0,2500);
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
