document.addEventListener('DOMContentLoaded', () => {

    const fileInput = document.getElementById('edit-avatar');
    const fileNameDisplay = document.getElementById('file-name-display');

    if (fileInput) {
        fileInput.addEventListener('change', function(e) {
            if (e.target.files.length > 0) fileNameDisplay.textContent = e.target.files[0].name;
            else fileNameDisplay.textContent = "Файл не вибрано";
        });
    }
    
    const userString = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userString || !token) {
        window.location.href = '/'; 
        return;
    }

    let user = JSON.parse(userString);

    const nameEl = document.getElementById('profile-name');
    const emailEl = document.getElementById('profile-email');
    const dateEl = document.getElementById('profile-date'); 
    const avatarEl = document.getElementById('profile-avatar');
    
    const editModal = document.getElementById('edit-modal');
    const editBtn = document.getElementById('edit-btn');
    const closeEdit = document.querySelector('.close-edit');
    const editForm = document.getElementById('edit-profile-form'); 
    
    const editUsernameInput = document.getElementById('edit-username');
    const editEmailInput = document.getElementById('edit-email');      
    const editOldPasswordInput = document.getElementById('edit-old-password'); 
    const editNewPasswordInput = document.getElementById('edit-new-password'); 

    function renderProfile() {
        nameEl.textContent = user.username;
        emailEl.textContent = user.email || "Не вказано";
        avatarEl.src = user.avatar || 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
        
        if (user.createdAt) {
            const dateObj = new Date(user.createdAt);
            dateEl.textContent = dateObj.toLocaleDateString('uk-UA');
        } else {
            dateEl.textContent = "Невідома дата";
        }
    }

    renderProfile();

    editBtn.onclick = () => {
        editUsernameInput.value = user.username;
        editEmailInput.value = user.email || ''; 
        editOldPasswordInput.value = ''; 
        editNewPasswordInput.value = ''; 
        
        if (fileInput) fileInput.value = ''; 
        if (fileNameDisplay) fileNameDisplay.textContent = 'Файл не вибрано';
        
        editModal.style.display = 'flex';
    };

    closeEdit.onclick = () => editModal.style.display = 'none';
    window.onclick = (e) => { if (e.target == editModal) editModal.style.display = 'none'; };

    const formElement = editForm || document.getElementById('edit-form'); 

    formElement.onsubmit = async (e) => {
        e.preventDefault();

        const formData = new FormData();
        formData.append('username', editUsernameInput.value);
        formData.append('email', editEmailInput.value); 
        
        const newPass = editNewPasswordInput.value.trim();
        const oldPass = editOldPasswordInput.value.trim();

        if (newPass !== "") {
            if (oldPass === "") {
                showToast("Введіть поточний пароль для підтвердження зміни пароля!", "error");
                return; 
            }
            formData.append('oldPassword', oldPass);
            formData.append('newPassword', newPass);
        }
        
        if (fileInput && fileInput.files.length > 0) formData.append('avatar', fileInput.files[0]);

        try {
            const { status, ok, data } = await window.api.updateProfile(formData, token);

            if (status === 401 || status === 403) {
                showToast("Сесія вичерпана. Увійдіть знову.", "error");
                localStorage.clear();
                setTimeout(() => window.location.href = '/', 1500);
                return;
            }

            if (ok) {
                user = { ...user, ...data.user };
                localStorage.setItem('user', JSON.stringify(user));
                renderProfile();
                showToast('Дані успішно оновлено!', 'success');
                editModal.style.display = 'none';
            } else {
                showToast(data.message || 'Помилка оновлення профілю', 'error');
            }
        } catch (err) {
            showToast('Помилка з\'єднання з сервером', 'error');
        }
    };


    async function loadSavedRoutes() {
        const grid = document.getElementById('saved-routes-grid');
        
        try {
            const savedItems = await window.api.getSavedRoutes(token);

            if (savedItems.length === 0) {
                grid.innerHTML = '<p style="color: var(--text-muted);">Ви ще не зберегли жодного маршруту.</p>';
                return;
            }

            grid.innerHTML = savedItems.map(item => {
                const route = item.route; 
                if(!route) return ''; 

                const pointsCount = item.activeStopIndices ? item.activeStopIndices.length : route.stops.length;
                const distanceText = route.distance ? ` <span><i class="fa-solid fa-route"></i> ${route.distance}</span>` : '';

                const imageHtml = (route.image && route.image !== 'assets/default.jpg') 
                    ? `<img src="${route.image}" alt="${route.title}">` 
                    : '';

                return `
                <div class="route-card-mini" style="cursor: default;">
                    ${imageHtml}
                    <div class="mini-content">
                        <h4>${route.title}</h4>
                        <div class="mini-meta" style="margin-bottom: 10px;">
                            <span><i class="fa-solid fa-location-dot"></i> ${pointsCount} т.</span> 
                            <span><i class="fa-regular fa-clock"></i> ${route.duration}</span>
                            ${distanceText}
                        </div>
                        
                        <a href="/?routeId=${route._id}" class="btn-sys btn-sys-primary" style="margin-bottom: 5px;">
                            <i class="fa-solid fa-eye"></i> Відкрити на карті
                        </a>

                        <button onclick="removeSavedRoute('${route._id}')" class="btn-sys btn-sys-outline-danger">
                            <i class="fa-solid fa-trash-can"></i> Видалити
                        </button>
                    </div>
                </div>
            `}).join('');

        } catch (err) {
            grid.innerHTML = '<p style="color: #e74c3c;">Помилка завантаження збережених маршрутів.</p>';
        }
    }

    async function loadCreatedRoutes() {
        const grid = document.getElementById('created-routes-grid');
        
        try {
            const myRoutes = await window.api.fetchMyCreatedRoutes(token);

            if (myRoutes.length === 0) {
                grid.innerHTML = '<p style="color: var(--text-muted);">Ви ще не створили жодного власного маршруту.</p>';
                return;
            }

            grid.innerHTML = myRoutes.map(route => {
                const statusBadge = route.isPublic 
                    ? `<span style="background: #27ae60; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;"><i class="fa-solid fa-earth-europe"></i> Публічний</span>`
                    : `<span style="background: #7f8c8d; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;"><i class="fa-solid fa-lock"></i> Приватний</span>`;

                const publishButtonHtml = !route.isPublic 
                    ? `<button onclick="publishRoute('${route._id}')" class="btn-sys btn-sys-success" style="margin-bottom: 5px;"><i class="fa-solid fa-earth-europe"></i> Опублікувати</button>`
                    : `<button onclick="unpublishRoute('${route._id}')" class="btn-sys btn-sys-secondary" style="margin-bottom: 5px;"><i class="fa-solid fa-eye-slash"></i> Сховати маршрут</button>`;

                const deleteButtonHtml = `<button onclick="deleteCreatedRoute('${route._id}')" class="btn-sys btn-sys-outline-danger"><i class="fa-solid fa-trash-can"></i> Видалити</button>`;

                const distanceText = route.distance ? ` <span><i class="fa-solid fa-route"></i> ${route.distance}</span>` : '';

                const imageHtml = (route.image && route.image !== 'assets/default.jpg') 
                    ? `<img src="${route.image}" alt="${route.title}">` 
                    : '';

                return `
                <div class="route-card-mini" style="cursor: default; border-color: var(--primary-color);">
                    ${imageHtml}
                    <div class="mini-content">
                        <div style="display: flex; justify-content: space-between; align-items: start;">
                            <h4>${route.title}</h4>
                            ${statusBadge}
                        </div>
                        <div class="mini-meta" style="margin-bottom: 10px;">
                            <span><i class="fa-solid fa-location-dot"></i> ${route.stops ? route.stops.length : 0} т.</span> 
                            <span><i class="fa-regular fa-clock"></i> ${route.duration}</span>
                            ${distanceText}
                        </div>
                        
                        <a href="/?routeId=${route._id}" class="btn-sys btn-sys-primary" style="margin-bottom: 5px;">
                            <i class="fa-solid fa-eye"></i> Відкрити на карті
                        </a>

                        <a href="/?editRouteId=${route._id}" class="btn-sys btn-sys-warning" style="margin-bottom: 5px;">
                            <i class="fa-solid fa-pen"></i> Редагувати
                        </a>

                        ${publishButtonHtml}
                        ${deleteButtonHtml}

                    </div>
                </div>
            `}).join('');

        } catch (err) {
            grid.innerHTML = '<p style="color: #e74c3c;">Помилка завантаження створених маршрутів.</p>';
        }
    }

    loadSavedRoutes();
    loadCreatedRoutes();


    window.removeSavedRoute = async (id) => {
        const isConfirmed = await showConfirm('Видалити цей маршрут зі збережених?');
        if(!isConfirmed) return;
        
        try {
            const { ok } = await window.api.deleteSavedRoute(id, token);
            
            if (ok) {
                const updatedRoutes = user.savedRoutes.filter(item => {
                    const itemId = item.route._id || item.route;
                    return itemId !== id;
                });
                user.savedRoutes = updatedRoutes;
                localStorage.setItem('user', JSON.stringify(user));

                loadSavedRoutes(); 
                showToast('Маршрут видалено!', 'success');
            } else {
                showToast('Помилка видалення', 'error');
            }
        } catch (err) {
            showToast('Помилка з\'єднання', 'error');
        }
    };

    window.publishRoute = async (id) => {
        const isConfirmed = await showConfirm('Ви впевнені? Після публікації всі користувачі сайту зможуть бачити ваш маршрут!');
        if(!isConfirmed) return;
        
        try {
            const res = await fetch(`/api/routes/${id}/publish`, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                showToast('Успіх! Ваш маршрут тепер доступний для всіх!', 'success');
                loadCreatedRoutes(); 
            } else {
                showToast('Помилка публікації', 'error');
            }
        } catch (err) {
            showToast('Помилка з\'єднання', 'error');
        }
    };

    window.unpublishRoute = async (id) => {
        const isConfirmed = await showConfirm('Сховати маршрут? Його більше не будуть бачити інші користувачі.');
        if(!isConfirmed) return;
        
        try {
            const res = await fetch(`/api/routes/${id}/unpublish`, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                showToast('Маршрут приховано. Він знову приватний!', 'success');
                loadCreatedRoutes(); 
            } else {
                showToast('Помилка приховування', 'error');
            }
        } catch (err) {
            showToast('Помилка з\'єднання', 'error');
        }
    };

    window.deleteCreatedRoute = async (id) => {
        const isConfirmed = await showConfirm('Назавжди видалити цей маршрут? Цю дію неможливо скасувати!');
        if(!isConfirmed) return;
        
        try {
            const { ok } = await window.api.deleteCreatedRoute(id, token);
            if (ok) {
                showToast('Ваш маршрут успішно видалено з бази!', 'success');
                loadCreatedRoutes(); 
            } else {
                showToast('Помилка видалення', 'error');
            }
        } catch (err) {
            showToast('Помилка з\'єднання', 'error');
        }
    };

    document.getElementById('logout-btn-page').addEventListener('click', async () => {
        const isConfirmed = await showConfirm('Ви дійсно хочете вийти?');
        if (isConfirmed) {
            localStorage.clear();
            window.location.href = '/';
        }
    });
});