(() => {
  const storageKey = 'entry-door-project-brief-v1';
  const fieldNames = ['project', 'quantity', 'destination', 'width', 'height', 'unit', 'opening', 'notes'];
  const saveButtons = [...document.querySelectorAll('[data-save-design]')];
  const counts = [...document.querySelectorAll('[data-brief-count]')];
  const list = document.querySelector('[data-brief-list]');
  const empty = document.querySelector('[data-brief-empty]');
  const form = document.querySelector('[data-brief-form]');
  const output = document.querySelector('[data-brief-output]');
  const copy = document.querySelector('[data-brief-copy]');
  const download = document.querySelector('[data-brief-download]');
  const whatsapp = document.querySelector('[data-brief-whatsapp]');
  const whatsappBase = whatsapp?.href;
  const status = document.querySelector('[data-brief-status]');
  const storageStatus = document.querySelector('[data-brief-storage]');
  const total = form?.querySelector('[data-total-quantity]');
  const legacyOpening = form?.querySelector('[data-legacy-opening]');
  const items = [...(list?.querySelectorAll('[data-brief-item]') ?? [])].map(item => ({
    item, slug: item.dataset.briefItem, name: item.dataset.briefName,
    code: item.dataset.briefCode, url: item.dataset.briefUrl,
    remove: item.querySelector('[data-remove-design]'),
    quantity: item.querySelector('[data-item-quantity]'),
  }));
  const emptyState = () => ({ designs: [], fields: {}, quantities: {}, configurations:{}, specifications:{} });
  let state = emptyState();
  let persistent = true;
  let hasSavedData = false;

  function readState() {
    if (!persistent) return state;
    try {
      const raw = localStorage.getItem(storageKey);
      const value = raw ? JSON.parse(raw) : null;
      hasSavedData = !!value && typeof value === 'object';
      if (!hasSavedData) return emptyState();
      const designs = [...new Set((Array.isArray(value.designs) ? value.designs : [])
        .filter(slug => typeof slug === 'string' && slug))];
      const fields = Object.fromEntries(fieldNames.filter(key => typeof value.fields?.[key] === 'string')
        .map(key => [key, value.fields[key]]));
      const quantities = Object.fromEntries(Object.entries(value.quantities ?? {})
        .filter(([slug, quantity]) => designs.includes(slug) && typeof quantity === 'string'));
      // The old brief had one quantity for the whole project. Only a single
      // selected model makes that quantity attributable to one door.
      if (!value.quantities && designs.length === 1 && fields.quantity?.trim()) {
        quantities[designs[0]] = fields.quantity;
        delete fields.quantity;
      }
      const configurations=Object.fromEntries(Object.entries(value.configurations||{}).filter(([key,entries])=>designs.includes(key)&&Array.isArray(entries)).map(([key,entries])=>[key,entries.filter(x=>typeof x==='string')]));
      const specifications = {};
      for (const slug of designs) {
        const saved = value.specifications?.[slug];
        if (!saved || typeof saved !== 'object') continue;
        specifications[slug] = Object.fromEntries(Object.entries(saved).filter(([,v])=>typeof v==='string'));
      }
      return { designs, fields, quantities, configurations, specifications };
    } catch {
      persistent = false;
      hasSavedData = false;
      return state;
    }
  }

  function writeState(next) {
    state = next;
    if (persistent) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
        hasSavedData = true;
      } catch {
        persistent = false;
        hasSavedData = false;
      }
    }
    window.dispatchEvent(new Event('entry-door-brief-change'));
  }

  function opening(fields) {
    const width = fields.width?.trim();
    const height = fields.height?.trim();
    const unit = fields.unit === 'in' ? 'in' : 'mm';
    if (width && height) return `${width} × ${height} ${unit}`;
    if (width) return `Width ${width} ${unit}`;
    if (height) return `Height ${height} ${unit}`;
    return fields.opening?.trim() || '';
  }

  function quantity(brief, slug) {
    const itemQuantity = brief.quantities[slug]?.trim();
    if (itemQuantity) return itemQuantity;
    if (!brief.designs.length || (brief.designs.length === 1 && brief.designs[0] === slug)) {
      return brief.fields.quantity?.trim() || '';
    }
    return '';
  }

  window.EntryDoorBrief = { read: readState, opening, quantity };
  window.EntryDoorBrief.addConfiguration=(slug,summary)=>{
    const latest=readState(),previous=latest.configurations[slug]||[];
    writeState({...latest,designs:[...new Set([...latest.designs,slug])],configurations:{...latest.configurations,[slug]:[...new Set([...previous,summary])]}});
    render();
    return persistent;
  };

  const quick=document.querySelector('[data-quick]');
  if(quick){
    quick.hidden=false;
    const input=quick.querySelector('input'),message=quick.querySelector('p');
    quick.addEventListener('submit',event=>{
      event.preventDefault();
      const match=/^(?:ed[ -]*)?(\d{1,2})$/i.exec(input.value.trim());
      const opd=/^(opd|ded|mmd|gd|wged|cks|gzl)[ -]?(\d{1,2})l?$/i.exec(input.value.trim());
      const ref=opd?opd[1].toUpperCase()+'-'+opd[2].padStart(2,'0')+'L':match?'ED-'+match[1].padStart(2,'0'):'';
      const row=items.find(r=>r.code===ref);
      if(!row){message.textContent='Enter a listed model number.';input.focus();return}
      const latest=readState(),exists=latest.designs.includes(row.slug);
      if(!exists)writeState({...latest,designs:[...latest.designs,row.slug]});
      else state=latest;
      render();
      input.value='';
      message.textContent=row.item.dataset.briefCode+(exists?' is already on your list.':' added.');
      row.quantity.focus();
    });
  }

  function selectedItems() {
    return items.filter(({ slug }) => state.designs.includes(slug));
  }

  function briefText() {
    const selected = selectedItems();
    const fields = state.fields;
    const lines = ['Hi, I’d like a quote for an entry door project.'];
    for (const { code, slug, url } of selected) {
      lines.push('', `${code}`, `Quantity: ${quantity(state, slug) || '___'}`, url);
      const spec = state.specifications[slug];
      if (spec) {
        if (opening(spec)) lines.push('Opening size: '+opening(spec));
        if (spec.choice) lines.push('Preference: '+spec.choice);
        if (spec.detail) lines.push('Details: '+spec.detail);
        if (spec.glass) lines.push('Glass preview (please confirm): '+spec.glass);
      }
      for(const option of state.configurations[slug]||[])lines.push('Configuration: '+option);
    }
    if (fields.quantity?.trim()) lines.push('', `Project-wide quantity: ${fields.quantity.trim()}`);
    lines.push('', `Delivery city and country: ${fields.destination?.trim() || '___'}`);
    const dimensions = opening(fields);
    if (dimensions) lines.push(`Project opening size: ${dimensions}`);
    if ((fields.width?.trim() || fields.height?.trim()) && fields.opening?.trim()) {
      lines.push(`Previously saved opening size: ${fields.opening.trim()}`);
    }
    if (fields.project?.trim()) lines.push(`Project name: ${fields.project.trim()}`);
    if (fields.notes?.trim()) lines.push('', `Notes: ${fields.notes.trim()}`);
    return lines.join('\n');
  }

  function updateOutput() {
    if (!output) return;
    const text = briefText();
    output.value = text;
    if (whatsappBase) {
      const url = new URL(whatsappBase);
      url.searchParams.set('text', text);
      whatsapp.href = url.href;
    }
    storageStatus.hidden = persistent && !hasSavedData;
    storageStatus.textContent = persistent ? (hasSavedData ? 'Saved in this browser' : '')
      : 'Browser storage is unavailable. Copy or download your brief to keep it.';
  }

  function announce(message) {
    if (status) {
      status.hidden = false;
      status.textContent = message;
    }
  }

  function render() {
    const selected = new Set(state.designs);
    for (const button of saveButtons) {
      const saved = selected.has(button.value);
      button.setAttribute('aria-pressed', String(saved));
      if(button.dataset.ref){
        button.textContent=saved?'✓ Saved':'+ Save';
        button.setAttribute('aria-label',(saved?'Saved · remove ':'Save ')+button.dataset.ref+(saved?' from':' to')+' project');
      }else button.textContent = saved ? 'Saved to project' : 'Save to project';
      if (button.closest('[data-pivot]')) {
        const remove = button.closest('[data-pivot]').querySelector('[data-remove-saved]');
        if (remove) remove.hidden = !saved;
        button.removeAttribute('aria-pressed');
        button.textContent=saved?'Update project':'Save to project';
      }
      button.hidden = false;
    }
    const count = list ? selectedItems().length : selected.size;
    for (const badge of counts) badge.textContent = count ? String(count) : '';
    for (const row of items) {
      row.item.hidden = !selected.has(row.slug);
      row.remove.hidden = row.item.hidden;
      row.quantity.value = state.quantities[row.slug] || '';
    }
    if (list) list.hidden = count === 0;
    if (empty) empty.hidden = count !== 0;
    if (form) {
      for (const name of fieldNames) form.elements.namedItem(name).value = state.fields[name] ?? (name === 'unit' ? 'mm' : '');
      total.hidden = count > 0 && !state.fields.quantity?.trim();
      legacyOpening.hidden = !state.fields.opening?.trim();
    }
    updateOutput();
  }

  function removeDesign(latest, slug) {
    const designs = latest.designs.filter(value => value !== slug);
    const quantities = { ...latest.quantities };
    const configurations = { ...latest.configurations };
    delete quantities[slug];
    delete configurations[slug];
    const specifications = { ...latest.specifications };
    delete specifications[slug];
    writeState({ ...latest, designs, quantities, configurations, specifications });
  }

  function saveSeriesDetails(panel, slug, latest) {
    const controls = panel.querySelector('fieldset').elements;
    for (const control of controls) if (!control.reportValidity()) return;
    const val = name => controls[name].value.trim();
    const spec = {choice:val('choice'), detail:val('detail'), glass:panel.dataset.paneChoice||''};
    if (panel.dataset.sizeEdited || latest.specifications[slug]?.unit) {
      Object.assign(spec,{width:val('width'),height:val('height'),unit:val('unit')});
    }
    if (panel.dataset.destinationEdited) latest.fields.destination=val('destination');
    latest.specifications[slug]=spec;
    latest.quantities[slug]=val('quantity');
    if(!latest.designs.includes(slug)) latest.designs.push(slug);
    writeState(latest);
    const saveStatus=panel.querySelector('[data-save-status]');
    if(saveStatus)saveStatus.textContent=persistent?'Saved in this browser':'Browser storage is unavailable. Copy or download your brief to keep it.';
    render();
  }
  for (const button of saveButtons) {
    const panel=button.closest('[data-pivot]');
    panel?.querySelector('[data-remove-saved]')?.addEventListener('click',()=>{
      removeDesign(readState(),button.value);
      render();
      panel.querySelector('[data-save-status]').textContent='Design removed from the project.';
      button.focus();
    });
    button.addEventListener('click', () => {
      const latest = readState();
      if(panel) {
        saveSeriesDetails(panel,button.value,latest);
        return;
      }
      if (latest.designs.includes(button.value)) removeDesign(latest, button.value);
      else writeState({ ...latest, designs: [...latest.designs, button.value] });
      render();
    });
  }

  for (const row of items) {
    row.quantity.addEventListener('input', () => {
      const latest = readState();
      writeState({ ...latest, quantities: { ...latest.quantities, [row.slug]: row.quantity.value } });
      updateOutput();
    });
    row.remove.addEventListener('click', () => {
      const latest = readState();
      removeDesign(latest, row.slug);
      render();
      announce('Design removed from the project.');
      (selectedItems()[0]?.quantity ?? empty?.querySelector('a') ?? form?.elements.destination)?.focus();
    });
  }

  form?.addEventListener('submit', event => event.preventDefault());
  form?.addEventListener('input', event => {
    const { name, value } = event.target;
    if (!fieldNames.includes(name)) return;
    const latest = readState();
    writeState({ ...latest, fields: { ...latest.fields, [name]: value } });
    updateOutput();
  });

  copy?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(briefText());
      announce('Project brief copied.');
    } catch {
      output.focus();
      output.select();
      announce('Project brief selected. Use your device’s copy command.');
    }
  });

  download?.addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([briefText()], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'entry-door-project-brief.txt';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Project brief download started.');
  });

  function refresh() {
    state = readState();
    render();
    window.dispatchEvent(new Event('entry-door-brief-change'));
  }
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) refresh();
  });
  window.addEventListener('pageshow', refresh);
  state = readState();
  render();
  for (const control of [form, copy, download, output]) if (control) control.hidden = false;
})();
