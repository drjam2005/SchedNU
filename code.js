(async () => {
  try {
    const delay = ms => new Promise(res => setTimeout(res, ms));
    const tableEl = document.querySelector('table');
    if (!tableEl) { console.error('No table found.'); return; }

    const headers = [...tableEl.querySelectorAll('thead th')].map(th => th.innerText.trim());
    const allRows = [];
    const getRows = () => [...tableEl.querySelectorAll('tbody tr')].map(tr =>
      [...tr.querySelectorAll('td')].map(td => td.innerText.trim())
    );

    allRows.push(...getRows());
    let page = 1;

    while (true) {
      const nextBtn = [...document.querySelectorAll('a, button')]
        .find(el => el.innerText.trim() === 'Next');

      if (!nextBtn || nextBtn.classList.contains('disabled') || nextBtn.parentElement?.classList.contains('disabled')) {
        break;
      }

      const firstRowBefore = tableEl.querySelector('tbody tr')?.innerText;
      nextBtn.click();

      let attempts = 0;
      while (tableEl.querySelector('tbody tr')?.innerText === firstRowBefore && attempts < 25) {
        await delay(300);
        attempts++;
      }
      await delay(400);

      allRows.push(...getRows());
      page++;
      console.log(`Page ${page}: ${allRows.length} rows collected...`);
    }

    const csv = [
      headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','),
      ...allRows.map(row => row.map(c => `"${c.replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    window._adnuCSV = csv;

    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `myadnu_all_offerings_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    console.log(`DONE! ${allRows.length} rows saved.`);
    console.log('If no file downloaded, type: copy(window._adnuCSV)');
  } catch (err) {
    console.error('Error:', err.message);
  }
})();
