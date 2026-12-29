/* ==========================================================================
   FINMATE – Family Vision Board View (Phase 2)
   Dream categories, optional image, target year, estimated cost, priority
   ========================================================================== */

(function (global) {
  'use strict';

  const Finmate = (global.Finmate = global.Finmate || {});
  const e = Finmate.Helpers.escapeHTML;
  const Calc = Finmate.Calc;

  const CATEGORIES = [
    'Rumah Impian',
    'Kendaraan Impian',
    'Kebebasan Finansial',
    'Pendidikan Anak',
    'Kesehatan',
    'Ibadah',
    'Liburan',
    'Gaya Hidup Keluarga'
  ];

  const PRIORITIES = ['Tinggi', 'Sedang', 'Rendah'];

  const CATEGORY_IMAGES = {
    'Rumah Impian': 'assets/visual-home-asset.jpg',
    'Kendaraan Impian': 'assets/vision-vehicle.jpg',
    'Kebebasan Finansial': 'assets/vision-freedom.jpg',
    'Pendidikan Anak': 'assets/visual-education.jpg',
    'Kesehatan': 'assets/vision-health.jpg',
    'Ibadah': 'assets/visual-worship-travel.jpg',
    'Liburan': 'assets/visual-worship-travel.jpg',
    'Gaya Hidup Keluarga': 'assets/visual-family-hero.jpg'
  };

  let activeCategory = 'Semua';

  function priorityBadgeClass(priority) {
    if (priority === 'Tinggi') return 'badge-terracotta';
    if (priority === 'Sedang') return 'badge-warning';
    return 'badge-blue';
  }

  function compressImageFile(file, callback) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxWidth = 640;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () {
        callback('');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function render(state) {
    const list = Array.isArray(state.workspace.visionBoard) ? state.workspace.visionBoard : [];
    const filtered = activeCategory === 'Semua'
      ? list
      : list.filter(function (v) { return v.category === activeCategory; });

    const totalCost = list.reduce(function (acc, item) {
      return acc + Calc.parseIDR(item.estimatedCost);
    }, 0);
    const highCount = list.filter(function (v) { return v.priority === 'Tinggi'; }).length;
    const usedCategories = new Set(list.map(function (v) { return v.category; })).size;

    return `
      ${Finmate.UI.renderPageHeader(
        'Family Vision Board',
        'Visualisasikan impian besar keluarga lengkap dengan target tahun dan estimasi biaya.',
        `<button type="button" class="btn btn-primary" id="btn-add-vision">
           ${Finmate.UI.icon('plus', 15)} Tambah Impian
         </button>`
      )}

      <section class="kpi-grid-featured" style="margin-bottom: var(--space-6);">
        ${Finmate.UI.renderKpiCard({
          label: 'Total Impian',
          value: String(list.length),
          meta: `${usedCategories} dari ${CATEGORIES.length} kategori terisi`,
          icon: 'sparkles',
          tone: 'olive'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Prioritas Tinggi',
          value: String(highCount),
          meta: 'Fokus utama keluarga',
          icon: 'target',
          tone: 'terracotta'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Ditampilkan',
          value: String(filtered.length),
          meta: activeCategory === 'Semua' ? 'Semua kategori' : `Kategori: ${activeCategory}`,
          icon: 'compass',
          tone: 'blue'
        })}
        ${Finmate.UI.renderKpiCard({
          label: 'Total Estimasi Biaya',
          value: Calc.formatIDR(totalCost),
          meta: 'Akumulasi seluruh impian',
          icon: 'wallet',
          tone: 'gold'
        })}
      </section>

      <div class="filter-bar">
        <div class="tab-pills">
          <button type="button" class="tab-pill ${activeCategory === 'Semua' ? 'is-active' : ''}" data-vision-cat="Semua">
            Semua (${list.length})
          </button>
          ${CATEGORIES.map(function (cat) {
            const count = list.filter(function (v) { return v.category === cat; }).length;
            const active = activeCategory === cat ? 'is-active' : '';
            return `<button type="button" class="tab-pill ${active}" data-vision-cat="${e(cat)}">${e(cat)}${count > 0 ? ' (' + count + ')' : ''}</button>`;
          }).join('')}
        </div>
      </div>

      ${
        filtered.length > 0
          ? `<div class="vision-bento-grid">
              ${filtered
                .map(function (item, idx) {
                  const isFeatured = idx === 0 && filtered.length >= 2 && activeCategory === 'Semua';
                  const imgSrc = item.image || CATEGORY_IMAGES[item.category] || 'assets/visual-family-hero.jpg';
                  return `
                    <article class="vision-card ${isFeatured ? 'is-featured' : ''}">
                      <div class="vision-thumb">
                        <img src="${e(imgSrc)}" alt="${e(item.title)}" loading="lazy" />
                        <span class="badge vision-thumb-badge" style="background: rgba(255,255,255,0.94); color: #32392F; z-index: 3;">
                          ${e(item.category)}
                        </span>
                      </div>
                      <div class="vision-body">
                        <div class="vision-meta-row">
                          <span class="badge ${priorityBadgeClass(item.priority)}">Prioritas ${e(item.priority || 'Sedang')}</span>
                          <span class="badge" style="${isFeatured ? 'background: rgba(255,255,255,0.2); color: #FFFFFF;' : 'background: var(--color-beige-soft); color: var(--color-brown);'}">Target ${e(item.targetYear || '—')}</span>
                        </div>
                        <h3 style="font-size: ${isFeatured ? '1.65rem' : 'var(--text-lg)'};">${e(item.title)}</h3>
                        <p class="text-sm vision-desc ${isFeatured ? '' : 'text-muted'}" style="flex:1;">
                          ${e(item.description || 'Belum ada deskripsi impian.')}
                        </p>
                        <div class="vision-cost-box">
                          <span class="metric-cell-label">Estimasi Biaya</span>
                          <span class="metric-cell-value">${e(Calc.formatIDR(item.estimatedCost))}</span>
                        </div>
                        <div class="vision-footer">
                          <button type="button" class="btn ${isFeatured ? 'btn-secondary' : 'btn-secondary'} btn-sm" data-edit-vision="${e(item.id)}" style="${isFeatured ? 'background: rgba(255,255,255,0.92);' : ''}">
                            ${Finmate.UI.icon('edit', 14)} Edit
                          </button>
                          <button type="button" class="btn btn-danger btn-sm" data-delete-vision="${e(item.id)}" style="${isFeatured ? 'background: rgba(179,86,72,0.88); color:#FFFFFF;' : ''}">
                            ${Finmate.UI.icon('trash', 14)} Hapus
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
          : `<div class="card">
              ${Finmate.UI.renderEmptyState({
                icon: 'sparkles',
                title: activeCategory === 'Semua' ? 'Vision Board masih kosong' : `Belum ada impian di kategori ${activeCategory}`,
                description: 'Mulai tambahkan impian rumah, pendidikan anak, ibadah, atau liburan keluarga Anda.',
                actionHtml: '<button type="button" class="btn btn-primary" id="btn-add-vision-empty">Tambah Impian Pertama</button>'
              })}
            </div>`
      }
    `;
  }

  function openVisionModal(existing) {
    const isEdit = Boolean(existing);
    const v = existing || {
      title: '',
      category: activeCategory !== 'Semua' ? activeCategory : CATEGORIES[0],
      description: '',
      image: '',
      targetYear: new Date().getFullYear() + 2,
      estimatedCost: 0,
      priority: 'Tinggi'
    };

    let uploadedDataUrl = v.image || '';

    Finmate.UI.openModal({
      title: isEdit ? 'Edit Impian Keluarga' : 'Tambah Impian Baru',
      bodyHtml: `
        <form id="vision-form" class="list-stack" novalidate>
          <div class="form-group">
            <label class="form-label" for="vb-title">Judul Impian</label>
            <input class="form-control" id="vb-title" name="title" type="text" value="${e(v.title)}" placeholder="Contoh: Rumah 2 Lantai Ramah Anak" required />
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="vb-category">Kategori</label>
              <select class="form-control" id="vb-category" name="category">
                ${CATEGORIES.map(function (c) {
                  return `<option value="${e(c)}" ${v.category === c ? 'selected' : ''}>${e(c)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="vb-priority">Prioritas</label>
              <select class="form-control" id="vb-priority" name="priority">
                ${PRIORITIES.map(function (p) {
                  return `<option value="${e(p)}" ${v.priority === p ? 'selected' : ''}>${e(p)}</option>`;
                }).join('')}
              </select>
            </div>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="vb-year">Target Tahun</label>
              <input class="form-control" id="vb-year" name="targetYear" type="number" min="2024" max="2100" value="${e(v.targetYear || '')}" placeholder="2028" />
            </div>
            <div class="form-group">
              <label class="form-label" for="vb-cost">Estimasi Biaya (Rp)</label>
              <input class="form-control" id="vb-cost" name="estimatedCost" type="number" min="0" step="100000" value="${Calc.parseIDR(v.estimatedCost)}" placeholder="0" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="vb-desc">Deskripsi Impian</label>
            <textarea class="form-control" id="vb-desc" name="description" placeholder="Ceritakan mengapa impian ini bermakna bagi keluarga...">${e(v.description || '')}</textarea>
          </div>

          <div class="form-group">
            <label class="form-label" for="vb-img-url">URL Gambar (Opsional)</label>
            <input class="form-control" id="vb-img-url" name="imageUrl" type="url" value="${v.image && !v.image.startsWith('data:') ? e(v.image) : ''}" placeholder="https://..." />
            <span class="form-hint">Atau unggah gambar dari perangkat (otomatis dikompres):</span>
            <input class="form-control" id="vb-img-file" type="file" accept="image/*" style="padding: 0.4rem;" />
            <div id="vb-img-status" class="text-xs text-olive">${v.image ? 'Gambar saat ini terpasang.' : ''}</div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="submit" form="vision-form" class="btn btn-primary">${isEdit ? 'Simpan Perubahan' : 'Simpan Impian'}</button>
      `,
      onMount: function (modalRoot, close) {
        const fileInput = modalRoot.querySelector('#vb-img-file');
        const urlInput = modalRoot.querySelector('#vb-img-url');
        const imgStatus = modalRoot.querySelector('#vb-img-status');

        if (fileInput) {
          fileInput.addEventListener('change', function () {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            compressImageFile(file, function (dataUrl) {
              if (dataUrl) {
                uploadedDataUrl = dataUrl;
                if (urlInput) urlInput.value = '';
                if (imgStatus) imgStatus.textContent = 'Gambar lokal siap disimpan.';
              }
            });
          });
        }

        const form = modalRoot.querySelector('#vision-form');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          const fd = new FormData(form);
          const title = String(fd.get('title') || '').trim();
          const targetYear = String(fd.get('targetYear') || '').trim();
          const estimatedCost = Calc.parseIDR(fd.get('estimatedCost'));
          const imageUrl = String(fd.get('imageUrl') || '').trim();

          if (!title) {
            Finmate.Helpers.showToast('Judul impian wajib diisi.', 'danger');
            return;
          }
          if (targetYear && (Number(targetYear) < 2020 || Number(targetYear) > 2100)) {
            Finmate.Helpers.showToast('Target tahun tidak valid.', 'danger');
            return;
          }

          if (imageUrl && !/^(https?:\/\/|data:image\/)/i.test(imageUrl)) {
            Finmate.Helpers.showToast('URL gambar harus diawali https:// atau http://.', 'danger');
            return;
          }

          const finalImage = imageUrl || uploadedDataUrl || '';
          const payload = {
            id: isEdit ? v.id : Finmate.Helpers.generateId('vb'),
            title,
            category: String(fd.get('category') || CATEGORIES[0]),
            priority: String(fd.get('priority') || 'Sedang'),
            targetYear: targetYear || '',
            estimatedCost,
            description: String(fd.get('description') || '').trim(),
            image: finalImage,
            updatedAt: new Date().toISOString()
          };

          Finmate.Store.updateWorkspace(function (ws) {
            ws.visionBoard = ws.visionBoard || [];
            if (isEdit) {
              ws.visionBoard = ws.visionBoard.map(function (item) {
                return item.id === v.id ? payload : item;
              });
            } else {
              ws.visionBoard.unshift(payload);
            }
          }, isEdit ? `Memperbarui Vision Board: ${title}.` : `Menambahkan Vision Board: ${title}.`);

          close();
          Finmate.Helpers.showToast(isEdit ? 'Impian berhasil diperbarui.' : 'Impian ditambahkan ke Vision Board.', 'success');
        });
      }
    });
  }

  function confirmDelete(item) {
    Finmate.UI.openModal({
      title: 'Hapus Impian',
      bodyHtml: `<p class="text-sm">Yakin ingin menghapus impian <strong>${e(item.title)}</strong> dari Vision Board?</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-modal-close>Batal</button>
        <button type="button" class="btn btn-danger" id="btn-confirm-del-vision">Ya, Hapus</button>
      `,
      onMount: function (modalRoot, close) {
        modalRoot.querySelector('#btn-confirm-del-vision').addEventListener('click', function () {
          Finmate.Store.updateWorkspace(function (ws) {
            ws.visionBoard = (ws.visionBoard || []).filter(function (v) { return v.id !== item.id; });
          }, `Menghapus Vision Board: ${item.title}.`);
          close();
          Finmate.Helpers.showToast('Impian telah dihapus.');
        });
      }
    });
  }

  function bindEvents(rootEl, rerender) {
    const addBtn = rootEl.querySelector('#btn-add-vision');
    if (addBtn) addBtn.addEventListener('click', function () { openVisionModal(null); });

    const emptyAddBtn = rootEl.querySelector('#btn-add-vision-empty');
    if (emptyAddBtn) emptyAddBtn.addEventListener('click', function () { openVisionModal(null); });

    rootEl.querySelectorAll('[data-vision-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeCategory = btn.getAttribute('data-vision-cat');
        rerender();
      });
    });

    rootEl.querySelectorAll('[data-edit-vision]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-edit-vision');
        const found = (Finmate.Store.state.workspace.visionBoard || []).find(function (v) { return v.id === id; });
        if (found) openVisionModal(found);
      });
    });

    rootEl.querySelectorAll('[data-delete-vision]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-delete-vision');
        const found = (Finmate.Store.state.workspace.visionBoard || []).find(function (v) { return v.id === id; });
        if (found) confirmDelete(found);
      });
    });
  }

  Finmate.Views = Finmate.Views || {};
  Finmate.Views.VisionBoard = {
    CATEGORIES,
    render,
    bindEvents
  };
})(window);
