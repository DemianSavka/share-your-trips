document.addEventListener('DOMContentLoaded', () => {

    const builderPanel = document.getElementById('route-builder-panel');
    const detailsPanel = document.getElementById('route-details-panel');
    const createRouteBtn = document.getElementById('create-new-route-btn');
    const closeBuilderBtn = document.getElementById('close-builder-btn');
    const builderStopsList = document.getElementById('builder-stops-list');
    const saveCustomRouteBtn = document.getElementById('save-custom-route-btn');
    const newRouteTitle = document.getElementById('new-route-title');
    const newRouteDesc = document.getElementById('new-route-desc');
    const newRouteDuration = document.getElementById('new-route-duration');

    window.editingRouteId = null;

    window.mainRouteFiles = []; 
    window.mainRouteExistingImages = [];
    window.tempStopFiles = []; 
    window.tempExistingImages = []; 

    if (newRouteDesc && !document.getElementById('new-route-image-container')) {
        const imgContainer = document.createElement('div');
        imgContainer.id = 'new-route-image-container';
        imgContainer.style.marginBottom = '15px';
        imgContainer.innerHTML = `
            <label style="display:block; margin-bottom:8px; font-weight:bold; font-size:0.95rem; color:var(--text-main);">📸 Фото маршруту (можна додавати по одному або кілька):</label>
            <input type="file" id="new-route-image" accept="image/*" multiple style="width:100%; padding:8px; border:1px dashed var(--primary-color); border-radius:5px; background:var(--bg-card); cursor:pointer; color:var(--text-main);">
            <div id="route-images-preview" style="display:flex; gap:10px; flex-wrap:wrap; margin-top:10px;"></div>
        `;
        newRouteDesc.parentNode.insertBefore(imgContainer, newRouteDesc.nextSibling);

        document.getElementById('new-route-image').addEventListener('change', function(e) {
            window.mainRouteFiles = [...window.mainRouteFiles, ...Array.from(e.target.files)];
            window.renderMainRoutePreviews();
            this.value = ''; 
        });
    }

    window.renderMainRoutePreviews = () => {
        const previewContainer = document.getElementById('route-images-preview');
        if (!previewContainer) return;
        previewContainer.innerHTML = '';
        
        window.mainRouteExistingImages.forEach((img, i) => {
            previewContainer.innerHTML += `
            <div style="position:relative; display:inline-block;">
                <img src="${img}" style="width:80px; height:80px; object-fit:cover; border-radius:5px; border:1px solid var(--border-color);">
                <span onclick="window.removeMainExisting(${i})" style="position:absolute; top:-5px; right:-5px; background:#e74c3c; color:white; border-radius:50%; width:20px; height:20px; text-align:center; cursor:pointer; font-size:12px; line-height:20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">×</span>
            </div>`;
        });
        
        window.mainRouteFiles.forEach((file, i) => {
            const url = URL.createObjectURL(file);
            previewContainer.innerHTML += `
            <div style="position:relative; display:inline-block;">
                <img src="${url}" style="width:80px; height:80px; object-fit:cover; border-radius:5px; border:1px solid var(--border-color);">
                <span onclick="window.removeMainNew(${i})" style="position:absolute; top:-5px; right:-5px; background:#e74c3c; color:white; border-radius:50%; width:20px; height:20px; text-align:center; cursor:pointer; font-size:12px; line-height:20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">×</span>
            </div>`;
        });
    };

    window.removeMainExisting = (i) => { window.mainRouteExistingImages.splice(i, 1); window.renderMainRoutePreviews(); };
    window.removeMainNew = (i) => { window.mainRouteFiles.splice(i, 1); window.renderMainRoutePreviews(); };

    if (!document.getElementById('stop-edit-modal')) {
        const modalHtml = `
        <div id="stop-edit-modal" class="modal" style="display:none; z-index: 1000;">
            <div class="modal-content" style="max-width:560px; width:90%;">
                <span class="close-stop-edit" style="float:right; cursor:pointer; font-size:1.5rem; color:var(--text-muted);">×</span>
                <h3 id="stop-edit-title" style="margin-top:0; color:var(--text-main); margin-bottom: 20px;">Редагування точки</h3>

                <label style="display:block; margin-bottom:5px; font-weight:bold; font-size:0.9rem; color:var(--text-main); text-align: left;">Назва локації:</label>
                <input type="text" id="modal-stop-name" style="width:100%; padding:10px; border-radius:5px; border:1px solid var(--border-input); background:var(--bg-input); color:var(--text-main); margin-bottom:15px; box-sizing:border-box;">

                <label style="display:block; margin-bottom:5px; font-weight:bold; font-size:0.9rem; color:var(--text-main); text-align: left;">Опис локації:</label>
                <textarea id="modal-stop-desc" rows="3" placeholder="Напишіть свої враження..." style="width:100%; padding:10px; border-radius:5px; border:1px solid var(--border-input); background:var(--bg-input); color:var(--text-main); margin-bottom:15px; resize:vertical; box-sizing:border-box;"></textarea>

                <label style="display:block; margin-bottom:5px; font-weight:bold; font-size:0.9rem; color:var(--text-main); text-align: left;">Фотографії точки (можна додавати по одному або кілька):</label>
                <input type="file" id="modal-stop-image" accept="image/*" multiple style="width:100%; margin-bottom:10px; padding:8px; border:1px dashed var(--primary-color); border-radius:5px; background:var(--bg-card); cursor:pointer; color:var(--text-main);">
                <div id="modal-stop-images-preview" style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:15px; justify-content: flex-start;"></div>

                <button id="save-stop-edit-btn" class="btn-sys btn-sys-primary" style="width:100%;"><i class="fa-solid fa-check"></i> Зберегти точку</button>
            </div>
        </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    let currentEditingStopIndex = null;
    const stopModal = document.getElementById('stop-edit-modal');
    const stopNameInput = document.getElementById('modal-stop-name');
    const stopDescInput = document.getElementById('modal-stop-desc');
    const stopImgInput = document.getElementById('modal-stop-image');
    const stopImagesPreview = document.getElementById('modal-stop-images-preview');

    document.querySelector('.close-stop-edit').onclick = () => stopModal.style.display = 'none';
    
    stopImgInput.onchange = (e) => {
        window.tempStopFiles = [...window.tempStopFiles, ...Array.from(e.target.files)];
        window.renderModalPreviews();
        stopImgInput.value = ''; 
    };

    window.renderModalPreviews = () => {
        stopImagesPreview.innerHTML = '';
        
        window.tempExistingImages.forEach((img, i) => {
            stopImagesPreview.innerHTML += `
            <div style="position:relative; display:inline-block;">
                <img src="${img}" style="width:90px; height:90px; object-fit:cover; border-radius:8px; border:1px solid var(--border-color);">
                <span onclick="window.removeTempExisting(${i})" style="position:absolute; top:-5px; right:-5px; background:#e74c3c; color:white; border-radius:50%; width:20px; height:20px; text-align:center; cursor:pointer; font-size:12px; line-height:20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">×</span>
            </div>`;
        });
        
        window.tempStopFiles.forEach((file, i) => {
            const url = URL.createObjectURL(file);
            stopImagesPreview.innerHTML += `
            <div style="position:relative; display:inline-block;">
                <img src="${url}" style="width:90px; height:90px; object-fit:cover; border-radius:8px; border:1px solid var(--border-color);">
                <span onclick="window.removeTempNew(${i})" style="position:absolute; top:-5px; right:-5px; background:#e74c3c; color:white; border-radius:50%; width:20px; height:20px; text-align:center; cursor:pointer; font-size:12px; line-height:20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2);">×</span>
            </div>`;
        });
    };

    window.removeTempExisting = (i) => { window.tempExistingImages.splice(i, 1); window.renderModalPreviews(); };
    window.removeTempNew = (i) => { window.tempStopFiles.splice(i, 1); window.renderModalPreviews(); };

    document.getElementById('save-stop-edit-btn').onclick = () => {
        if (currentEditingStopIndex !== null) {
            const stop = window.mapService.builderStops[currentEditingStopIndex];
            
            stop.name = stopNameInput.value.trim() || stop.name; 
            stop.description = stopDescInput.value;

            stop.rawFiles = [...window.tempStopFiles];
            stop.images = [...window.tempExistingImages];

            delete stop.rawFile; 
            delete stop.image;

            window.updateBuilderUI(window.mapService.builderStops);
            window.mapService.drawBuilderRoute(); 
            stopModal.style.display = 'none';
        }
    };

    window.openStopEditModal = (index) => {
        currentEditingStopIndex = index;
        const stop = window.mapService.builderStops[index];
        
        document.getElementById('stop-edit-title').textContent = `Редагування: ${stop.name}`;
        stopNameInput.value = stop.name;
        stopDescInput.value = stop.description === 'Власна зупинка' ? '' : (stop.description || '');
        stopImgInput.value = ''; 
        
        window.tempStopFiles = stop.rawFiles ? [...stop.rawFiles] : (stop.rawFile ? [stop.rawFile] : []);
        window.tempExistingImages = stop.images ? [...stop.images] : (stop.image ? [stop.image] : []);
        
        window.renderModalPreviews();
        stopModal.style.display = 'flex';
    };

    window.updateBuilderUI = (stops) => {
        if (stops.length === 0) {
            builderStopsList.innerHTML = '<p style="text-align:center; color:#999; font-size:0.8rem; margin-top:15px;">Поки що немає точок</p>';
            return;
        }
        
        builderStopsList.innerHTML = stops.map((stop, index) => {
            const hasDesc = stop.description && stop.description !== 'Власна зупинка';
            const hasImg = (stop.images && stop.images.length > 0) || (stop.rawFiles && stop.rawFiles.length > 0) || stop.image || stop.rawFile;

            let badges = '';
            if (hasDesc) badges += '<span style="font-size:0.7rem; background:#3498db; color:white; padding:3px 6px; border-radius:10px; margin-right:5px;"><i class="fa-solid fa-comment"></i> Опис</span>';
            if (hasImg) badges += '<span style="font-size:0.7rem; background:#27ae60; color:white; padding:3px 6px; border-radius:10px;"><i class="fa-solid fa-images"></i> Фото</span>';

            return `
            <li class="stop-item" style="margin-bottom:10px; background:var(--bg-card); padding:12px; border-radius:8px; border:1px solid var(--border-color); box-shadow:0 2px 4px rgba(0,0,0,0.05); display:flex; justify-content:space-between; align-items:center;">
                <div class="drag-handle" style="margin-right:10px; color:var(--text-muted); cursor:grab; font-size:1.2rem; padding: 5px;" title="Потягніть, щоб змінити порядок">
                    <i class="fa-solid fa-grip-vertical"></i>
                </div>
                
                <div style="flex:1; overflow:hidden; padding-right:10px;">
                    <span style="font-size:0.95rem; font-weight:bold; color:var(--text-main); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">📍 ${index + 1}. ${stop.name}</span>
                    <div style="margin-top:5px;">${badges}</div>
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                    <button onclick="window.openStopEditModal(${index})" style="background:#f39c12; border:none; color:white; padding:8px 10px; border-radius:5px; cursor:pointer; font-size:0.9rem;" title="Редагувати опис та фото"><i class="fa-solid fa-pen"></i></button>
                    <button onclick="window.mapService.removeBuilderStop(${index})" style="background:rgba(231, 76, 60, 0.1); border:1px solid #e74c3c; color:#e74c3c; padding:8px 10px; border-radius:5px; cursor:pointer; font-size:0.9rem;" title="Видалити точку"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </li>
        `}).join('');
    };

    if (typeof Sortable !== 'undefined' && builderStopsList) {
        Sortable.create(builderStopsList, {
            animation: 150,
            handle: '.drag-handle',
            ghostClass: 'sortable-ghost',
            onEnd: function (evt) {
                if (evt.oldIndex === evt.newIndex) return;

                const stops = window.mapService.builderStops;
                const [movedItem] = stops.splice(evt.oldIndex, 1);
                stops.splice(evt.newIndex, 0, movedItem);

                stops.forEach((stop, i) => { 
                    stop.idx = i; 
                    if (stop.name.startsWith('Зупинка')) stop.name = `Зупинка ${i + 1}`; 
                });

                window.updateBuilderUI(stops);
                window.mapService.drawBuilderRoute();
            }
        });
    }

    window.updateRoutingSummaryUI = (distance, duration) => {
        if (newRouteDuration && duration) {
            newRouteDuration.value = duration; 
        }

        let distanceDisplay = document.getElementById('calculated-distance-display');
        
        if (!distanceDisplay) {
            distanceDisplay = document.createElement('div');
            distanceDisplay.id = 'calculated-distance-display';
            distanceDisplay.style.cssText = 'font-size: 0.95rem; color: #27ae60; font-weight: bold; margin-bottom: 12px; padding: 8px; background: rgba(39, 174, 96, 0.1); border: 1px solid rgba(39, 174, 96, 0.3); border-radius: 5px; text-align: center;';
            
            if (newRouteDuration) {
                newRouteDuration.parentNode.insertBefore(distanceDisplay, newRouteDuration.nextSibling);
            }
        }

        if (distance && distance !== "0 км") {
            distanceDisplay.style.display = 'block';
            distanceDisplay.innerHTML = `<i class="fa-solid fa-route"></i> Загальна відстань: ${distance}`;
        } else {
            distanceDisplay.style.display = 'none';
        }
    };

    window.resetBuilderPanel = () => {
        newRouteTitle.value = '';
        newRouteDesc.value = '';
        if (newRouteDuration) newRouteDuration.value = ''; 
        
        window.mainRouteFiles = [];
        window.mainRouteExistingImages = [];
        window.renderMainRoutePreviews();
        
        const imgInput = document.getElementById('new-route-image');
        if (imgInput) imgInput.value = '';

        window.updateRoutingSummaryUI("", ""); 
        window.mapService.enableBuilderMode();
        window.updateBuilderUI([]);
    };

    if (createRouteBtn) {
        createRouteBtn.addEventListener('click', () => {
            const user = JSON.parse(localStorage.getItem('user'));
            if (!user) {
                if (window.showToast) window.showToast('Щоб створити маршрут, увійдіть в акаунт!', 'info');
                if (window.showAuthModal) window.showAuthModal(false);
                return;
            }
            
            window.editingRouteId = null; 
            saveCustomRouteBtn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Зберегти маршрут';
            
            if(detailsPanel) detailsPanel.style.display = 'none';
            builderPanel.style.display = 'block';
            window.resetBuilderPanel();
        });
    }

    if (closeBuilderBtn) {
        closeBuilderBtn.addEventListener('click', () => {
            builderPanel.style.display = 'none';
            window.editingRouteId = null;
            window.mapService.disableBuilderMode();
            if (window.applyFiltersAndRender) window.applyFiltersAndRender(); 
            
            if (new URLSearchParams(window.location.search).get('editRouteId')) {
                window.history.replaceState({}, document.title, "/");
            }
        });
    }

    if (saveCustomRouteBtn) {
        saveCustomRouteBtn.addEventListener('click', async () => {
            if (window.mapService.builderStops.length < 2) {
                if (window.showToast) window.showToast('Додайте мінімум 2 зупинки на карту!', 'error');
                return;
            }
            if (!newRouteTitle.value.trim()) {
                if (window.showToast) window.showToast('Введіть назву для вашого маршруту!', 'error');
                return;
            }

            const token = localStorage.getItem('token');
            const startCity = window.mapService.builderStops[0].name.split(',')[0]; 
            const routeDuration = newRouteDuration ? newRouteDuration.value.trim() : "";
            const finalDuration = routeDuration || window.mapService.calculatedDuration || "Невідомо";
            const finalDistance = window.mapService.calculatedDistance || ""; 

            const formData = new FormData();
            formData.append('title', newRouteTitle.value);
            formData.append('startPoint', startCity);
            formData.append('duration', finalDuration);
            formData.append('distance', finalDistance);
            formData.append('theme', "Користувацький");
            formData.append('description', newRouteDesc.value || "Власний маршрут створений користувачем");
            
            window.mainRouteFiles.forEach(file => formData.append('images', file));
            formData.append('existingImages', JSON.stringify(window.mainRouteExistingImages));

            const cleanStops = window.mapService.builderStops.map(stop => {
                const { rawFile, rawFiles, ...rest } = stop; 
                return rest;
            });
            formData.append('stops', JSON.stringify(cleanStops));

            window.mapService.builderStops.forEach((stop, i) => {
                if (stop.rawFiles && stop.rawFiles.length > 0) {
                    stop.rawFiles.forEach(file => formData.append(`stopImages_${i}`, file));
                }
            });

            saveCustomRouteBtn.disabled = true;
            saveCustomRouteBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Збереження...';

            try {
                const url = window.editingRouteId ? `/api/routes/${window.editingRouteId}` : '/api/routes';
                const method = window.editingRouteId ? 'PUT' : 'POST';
                const res = await fetch(url, { 
                    method, 
                    headers: { 'Authorization': `Bearer ${token}` }, 
                    body: formData 
                });

                if (res.ok) {
                    if (window.showToast) window.showToast(window.editingRouteId ? 'Оновлено!' : 'Створено!', 'success');
                    if(window.editingRouteId) {
                        setTimeout(() => window.location.href = '/profile.html', 1000); 
                    } else { 
                        builderPanel.style.display = 'none'; 
                        window.mapService.disableBuilderMode(); 
                        window.resetBuilderPanel(); 
                        if (window.fetchRoutes) await window.fetchRoutes(); 
                    }
                } else {
                    if (window.showToast) window.showToast('Помилка', 'error');
                }
            } catch (err) { 
                if (window.showToast) window.showToast('Помилка сервера', 'error'); 
            } finally { 
                saveCustomRouteBtn.disabled = false; 
                saveCustomRouteBtn.innerHTML = window.editingRouteId ? '<i class="fa-solid fa-floppy-disk"></i> Зберегти зміни' : '<i class="fa-solid fa-cloud-arrow-up"></i> Зберегти маршрут'; 
            }
        });
    }

    window.checkEditRouteUrl = () => {
        const urlParams = new URLSearchParams(window.location.search);
        const editRouteId = urlParams.get('editRouteId');
        
        if (editRouteId && window.allRoutes) {
            const routeToEdit = window.allRoutes.find(r => r._id === editRouteId);
            const user = JSON.parse(localStorage.getItem('user'));
            
            if (routeToEdit && user && routeToEdit.author === user.id) {
                window.editingRouteId = editRouteId; 
                
                if (detailsPanel) detailsPanel.style.display = 'none';
                builderPanel.style.display = 'block';
                
                newRouteTitle.value = routeToEdit.title;
                if (newRouteDuration) newRouteDuration.value = routeToEdit.duration;
                newRouteDesc.value = routeToEdit.description;

                window.mainRouteFiles = [];
                window.mainRouteExistingImages = routeToEdit.images ? [...routeToEdit.images] : (routeToEdit.image && routeToEdit.image !== 'assets/default.jpg' ? [routeToEdit.image] : []);
                window.renderMainRoutePreviews();
                
                window.mapService.enableBuilderMode();
                window.mapService.builderStops = JSON.parse(JSON.stringify(routeToEdit.stops));
                
                window.updateBuilderUI(window.mapService.builderStops);
                window.mapService.drawBuilderRoute();

                saveCustomRouteBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Зберегти зміни';
                window.history.replaceState({}, document.title, "/");
            }
        }
    }
});