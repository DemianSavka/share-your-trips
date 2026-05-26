document.addEventListener('DOMContentLoaded', () => {

    const landingPage = document.getElementById('landing-page');
    const startJourneyBtn = document.getElementById('start-journey-btn');
    
    if (landingPage && startJourneyBtn) {
        const userHasSession = sessionStorage.getItem('landingPassed');
        const userIsLoggedIn = localStorage.getItem('user');
        const isViewingSavedRoute = new URLSearchParams(window.location.search).get('routeId');

        if (userHasSession || userIsLoggedIn || isViewingSavedRoute) {
            landingPage.style.display = 'none';
        } else {
            startJourneyBtn.addEventListener('click', () => {
                landingPage.classList.add('hidden'); 
                sessionStorage.setItem('landingPassed', 'true'); 
                setTimeout(() => { landingPage.style.display = 'none'; }, 600);
            });
        }
    }
    
    window.mapService.init('map-container');
    window.allRoutes = [];
    
    let currentRouteState = [];    
    let currentRatingValue = 0;

    const listContainer = document.getElementById('routes-list-container');
    const filtersPanel = document.getElementById('filters-panel');
    const startPointInput = document.getElementById('start-point-input'); 
    const sortSelect = document.getElementById('sort-select');
    const detailsPanel = document.getElementById('route-details-panel');
    const builderPanel = document.getElementById('route-builder-panel');
    const stopsListEl = document.getElementById('stops-list');
    const detailTitle = document.getElementById('detail-title');
    const saveRouteBtn = document.getElementById('save-route-btn');

    const reviewsCountEl = document.getElementById('reviews-count');
    const addReviewBox = document.getElementById('add-review-box');
    const loginToReviewMsg = document.getElementById('login-to-review-msg');
    const reviewsListEl = document.getElementById('reviews-list');
    const starIcons = document.querySelectorAll('#star-rating-input .fa-star');
    const reviewTextInput = document.getElementById('review-text-input');
    const submitReviewBtn = document.getElementById('submit-review-btn');

    const authModal = document.getElementById('auth-modal');
    const authForm = document.getElementById('auth-form');
    const loginBtn = document.getElementById('login-btn');
    const registerBtn = document.getElementById('register-btn');
    const closeBtn = document.querySelector('.close-modal');
    const toggleModeBtn = document.getElementById('toggle-auth-mode');

    const majorCities = ["Київ", "Львів", "Одеса", "Дніпро", "Харків", "Запоріжжя", "Івано-Франківськ", "Тернопіль", "Луцьк", "Рівне", "Житомир", "Вінниця", "Хмельницький", "Чернівці", "Ужгород", "Черкаси", "Полтава", "Суми", "Чернігів", "Миколаїв", "Херсон", "Кропивницький"];

    function populateCitiesDatalist() {
        const datalist = document.getElementById('cities-list');
        if (!datalist) return;
        const routeCities = window.allRoutes.map(r => r.startPoint).filter(Boolean);
        const allCities = [...new Set([...majorCities, ...routeCities])].sort();
        datalist.innerHTML = allCities.map(city => `<option value="${city}">`).join('');
    }

    function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
        var R = 6371; 
        var dLat = (lat2 - lat1) * (Math.PI / 180);
        var dLon = (lon2 - lon1) * (Math.PI / 180);
        var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c; 
    }

    window.fetchRoutes = async function() {
        try {
            window.allRoutes = await window.api.fetchRoutes();
            const token = localStorage.getItem('token');
            if (token && window.api.fetchMyCreatedRoutes) {
                const myRoutes = await window.api.fetchMyCreatedRoutes(token);
                myRoutes.forEach(myRoute => {
                    if (!window.allRoutes.find(r => r._id === myRoute._id)) window.allRoutes.push(myRoute);
                });
            }
            populateCitiesDatalist();
            window.applyFiltersAndRender(true);
            checkUrlForViewRoute();
            if (window.checkEditRouteUrl) window.checkEditRouteUrl(); 
        } catch (err) {
            listContainer.innerHTML = '<p>Помилка завантаження даних</p>';
        }
    };

    let searchTimeout = null;
    window.applyFiltersAndRender = async function(allowClosest = true) {
        let displayedRoutes = [...window.allRoutes];
        if (filtersPanel) filtersPanel.style.display = 'block';

        const searchQuery = startPointInput ? startPointInput.value.trim().toLowerCase() : '';
        let isClosestMode = false;
        let cityNameForClosest = "";

        if (searchQuery !== '') {
            const filtered = displayedRoutes.filter(r => r.startPoint && r.startPoint.toLowerCase().includes(searchQuery));
            if (filtered.length > 0) {
                displayedRoutes = filtered;
            } else {
                if (!allowClosest) {
                    listContainer.innerHTML = '<p style="text-align:center; padding:20px; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Шукаємо...</p>';
                    return;
                }
                if (searchQuery.length > 2) {
                    listContainer.innerHTML = '<p style="text-align:center; padding:20px; color:var(--text-muted);"><i class="fa-solid fa-location-dot"></i> Знаходимо найближчі маршрути...</p>';
                    try {
                        const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(searchQuery)}&format=json&limit=1&accept-language=uk`);
                        const geoData = await geoRes.json();
                        
                        if (geoData && geoData.length > 0) {
                            const targetLat = parseFloat(geoData[0].lat);
                            const targetLon = parseFloat(geoData[0].lon);
                            cityNameForClosest = geoData[0].name || searchQuery;
                            isClosestMode = true;
                            
                            displayedRoutes = displayedRoutes.map(r => {
                                let dist = Infinity;
                                if (r.stops && r.stops.length > 0 && r.stops[0].coords) dist = getDistanceFromLatLonInKm(targetLat, targetLon, r.stops[0].coords.lat, r.stops[0].coords.lng);
                                return { ...r, distFromSearch: dist };
                            });
                            displayedRoutes.sort((a, b) => a.distFromSearch - b.distFromSearch);
                            displayedRoutes = displayedRoutes.slice(0, 20);
                        } else {
                            listContainer.innerHTML = `<p style="text-align:center; padding:20px; color:#e74c3c;">Місто "${searchQuery}" не знайдено на карті.</p>`;
                            return;
                        }
                    } catch (err) {
                        listContainer.innerHTML = `<p style="text-align:center; padding:20px; color:#e74c3c;">Помилка пошуку найближчих локацій.</p>`;
                        return;
                    }
                } else { displayedRoutes = []; }
            }
        }

        if (!isClosestMode) {
            const sortType = sortSelect ? sortSelect.value : 'rating_desc';
            if (sortType === 'rating_desc') displayedRoutes.sort((a, b) => b.rating - a.rating);
            else if (sortType === 'rating_asc') displayedRoutes.sort((a, b) => a.rating - b.rating);
            else if (sortType === 'duration_asc') displayedRoutes.sort((a, b) => parseInt(a.duration || 0) - parseInt(b.duration || 0));
            else if (sortType === 'duration_desc') displayedRoutes.sort((a, b) => parseInt(b.duration || 0) - parseInt(a.duration || 0));
            else if (sortType === 'reviews_desc') displayedRoutes.sort((a, b) => (b.reviews ? b.reviews.length : 0) - (a.reviews ? a.reviews.length : 0));
            else if (sortType === 'reviews_asc') displayedRoutes.sort((a, b) => (a.reviews ? a.reviews.length : 0) - (b.reviews ? b.reviews.length : 0));
        }

        renderSidebar(displayedRoutes, isClosestMode, cityNameForClosest);
        
        if (detailsPanel && detailsPanel.style.display === 'none' && (!builderPanel || builderPanel.style.display === 'none')) {
            window.mapService.showAllRouteMarkers(displayedRoutes); 
        }
    };

    function renderSidebar(routes, isClosestMode = false, cityName = "") {
        if (routes.length === 0) {
            listContainer.innerHTML = '<p style="text-align:center; padding:20px;">Маршрутів не знайдено <i class="fa-regular fa-face-frown"></i></p>';
            return;
        }

        let html = '';
        if (isClosestMode) {
            const cName = cityName.charAt(0).toUpperCase() + cityName.slice(1);
            html += `<div style="margin-bottom: 15px; padding: 12px; background: rgba(243, 156, 18, 0.1); border-left: 4px solid #f39c12; border-radius: 4px; font-size: 0.9rem; color: #d35400;"><strong>На жаль, у вашому місті немає маршрутів.</strong><br>Але ми знайшли найближчі маршути поблизу нього<b></b>:</div>`;
        }

        html += routes.map((route) => {
            const reviewCount = route.reviews ? route.reviews.length : 0;
            const distanceText = route.distance ? ` <span style="font-size: 0.75rem; color: #7f8c8d;">(${route.distance})</span>` : '';
            const displayImg = (route.images && route.images.length > 0) ? route.images[0] : (route.image || 'assets/default.jpg');
            
            let distBadge = '';
            if (isClosestMode && route.distFromSearch !== undefined && route.distFromSearch !== Infinity) {
                distBadge = `<span style="display:inline-block; margin-top:8px; font-size:0.75rem; background:#f39c12; color:white; padding:3px 8px; border-radius:12px;"><i class="fa-solid fa-location-arrow"></i> ~${Math.round(route.distFromSearch)} км від вас</span>`;
            }

            return `
            <div class="route-card-mini" onclick="selectRoute('${route._id}')">
                <img src="${displayImg}" alt="${route.title}">
                <div class="mini-content">
                    <div class="mini-header">
                        <h4>${route.title}</h4>
                        <span class="mini-rating"><i class="fa-solid fa-star" style="color: #f39c12;"></i> ${route.rating} <span style="font-size: 0.75rem; color: #999;">(${reviewCount})</span></span>
                    </div>
                    <div class="mini-meta">
                        <span><i class="fa-solid fa-location-dot"></i> ${route.stops ? route.stops.length : 0} т.${distanceText}</span>
                        <span><i class="fa-regular fa-clock"></i> ${route.duration}</span>
                    </div>
                    <p style="font-size: 0.9rem; color: #555;">${route.description ? route.description.substring(0, 60) : ''}...</p>
                    ${distBadge}
                </div>
            </div>
        `}).join('');
        listContainer.innerHTML = html;
    }
    window.selectRoute = (routeId) => {
        const route = window.allRoutes.find(r => r._id === routeId);
        if (!route) return;

        if (builderPanel) builderPanel.style.display = 'none';
        window.mapService.disableBuilderMode();

        currentRouteState = route.stops.map(stop => ({ ...stop, isRemoved: false }));
        const user = JSON.parse(localStorage.getItem('user'));
        let isSaved = false;

        if (user && user.savedRoutes) {
            const savedItem = user.savedRoutes.find(item => { const itemId = item.route._id || item.route; return itemId === routeId; });
            if (savedItem && savedItem.activeStopIndices) {
                isSaved = true;
                currentRouteState.forEach((stop, index) => { if (!savedItem.activeStopIndices.includes(index)) stop.isRemoved = true; });
            }
        }

        detailsPanel.style.display = 'block';
        detailTitle.innerHTML = `${route.title} <br><span style="font-size:0.9rem; color:#7f8c8d; font-weight:normal;">${route.distance ? '<i class="fa-solid fa-route"></i> ' + route.distance + ' | ' : ''}<i class="fa-regular fa-clock"></i> ${route.duration}</span>`;
        saveRouteBtn.dataset.routeId = route._id;
        if(submitReviewBtn) submitReviewBtn.dataset.routeId = route._id; 

        if (isSaved) {
            saveRouteBtn.innerHTML = '<i class="fa-solid fa-check"></i> Збережено'; saveRouteBtn.disabled = true;
        } else {
            saveRouteBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Зберегти зміни'; saveRouteBtn.disabled = false;
        }

        const activeStops = currentRouteState.map((s, i) => ({ ...s, idx: i })).filter(s => !s.isRemoved);
        window.mapService.drawActiveRoute(activeStops); 
        renderStopsLists();
        window.renderReviews(route); 
    };

    function renderStopsLists() {
        const activeStops = currentRouteState.map((s, i) => ({...s, idx: i})).filter(s => !s.isRemoved);
        const removedStops = currentRouteState.map((s, i) => ({...s, idx: i})).filter(s => s.isRemoved);

        let html = '';
        if (activeStops.length > 0) {
            html += activeStops.map(stop => {
                const imgHtml = stop.image ? `<img src="${stop.image}" style="width:100px; height:70px; object-fit:cover; border-radius:5px; margin-right:10px; border: 1px solid var(--border-color);">` : '';
                return `
                <li class="stop-item" style="display:flex; align-items:flex-start;">
                    ${imgHtml}
                    <div class="stop-info" style="flex:1;"><h4>${stop.idx + 1}. ${stop.name}</h4><p style="font-size:0.85rem;">${stop.description || ''}</p></div>
                    <button class="btn-delete-stop" onclick="toggleStop(${stop.idx})"><i class="fa-solid fa-trash-can"></i></button>
                </li>
            `}).join('');

            let googleMapsUrl = '';
            if (activeStops.length === 1) {
                googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${activeStops[0].coords.lat},${activeStops[0].coords.lng}`;
            } else if (activeStops.length >= 2) {
                const origin = `${activeStops[0].coords.lat},${activeStops[0].coords.lng}`;
                const destination = `${activeStops[activeStops.length-1].coords.lat},${activeStops[activeStops.length-1].coords.lng}`;
                const waypoints = activeStops.slice(1, -1).map(s => `${s.coords.lat},${s.coords.lng}`).join('|');
                googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}`;
                if (waypoints) googleMapsUrl += `&waypoints=${waypoints}`;
            }
            
            html += `
                <div style="margin-top: 15px; margin-bottom: 15px;">
                    <a href="${googleMapsUrl}" target="_blank" style="display: block; text-align: center; background: #4285F4; color: white; padding: 10px; border-radius: 5px; text-decoration: none; font-weight: bold; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: background 0.3s;">
                        <i class="fa-solid fa-map-location-dot"></i> Відкрити в навігаторі Google Maps
                    </a>
                </div>
            `;
        } else {
            html += '<p style="text-align:center; color:#999; padding: 10px;">Всі точки видалено</p>';
        }

        if (removedStops.length > 0) {
            html += `
                <div style="border-top: 2px dashed #eee; margin: 15px 0; padding-top: 10px;">
                    <h4 style="color: #777; font-size: 0.9rem; margin-bottom: 10px;">Видалені (можна повернути):</h4>
                    <ul style="list-style:none; padding:0; opacity: 0.8;">
                        ${removedStops.map(stop => `
                            <li class="stop-item" style="background: #fff5f5; border-left-color: #e74c3c;">
                                <div class="stop-info"><h4 style="text-decoration: line-through; color: #999;">${stop.idx + 1}. ${stop.name}</h4></div>
                                <button class="btn-restore-stop" onclick="toggleStop(${stop.idx})" style="background:#27ae60; color:white; border:none; padding:5px 12px; border-radius:5px; cursor:pointer; font-size: 1.1rem;"><i class="fa-solid fa-rotate-left"></i></button>
                            </li>
                        `).join('')}
                    </ul>
                </div>
            `;
        }
        stopsListEl.innerHTML = html;
        saveRouteBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Зберегти зміни';
        saveRouteBtn.disabled = false;
    }

    window.toggleStop = async (index) => {
        if (!currentRouteState[index].isRemoved) {
            const isConfirmed = await showConfirm('Ви дійсно хочете видалити цю зупинку з маршруту?');
            if (!isConfirmed) return; 
        }
        currentRouteState[index].isRemoved = !currentRouteState[index].isRemoved;
        const activeStops = currentRouteState.map((s, i) => ({ ...s, idx: i })).filter(s => !s.isRemoved);
        window.mapService.drawActiveRoute(activeStops); 
        renderStopsLists();
    };

    window.closeDetails = () => {
        detailsPanel.style.display = 'none';
        window.mapService.clearMap();
        window.applyFiltersAndRender(true);
        window.mapService.resetView();
    };

    if (saveRouteBtn) {
        saveRouteBtn.addEventListener('click', async () => {
            let user = JSON.parse(localStorage.getItem('user'));
            const token = localStorage.getItem('token');
            if (!user || !token) { window.showAuthModal(false); return; }

            const routeId = saveRouteBtn.dataset.routeId;
            const activeIndices = currentRouteState.map((s, i) => s.isRemoved ? null : i).filter(i => i !== null);

            try {
                const { ok, data } = await window.api.saveRoute(routeId, activeIndices, token);
                if (ok) {
                    if (window.showToast) window.showToast('Маршрут успішно збережено!', 'success');
                    saveRouteBtn.innerHTML = '<i class="fa-solid fa-check"></i> Збережено'; saveRouteBtn.disabled = true;
                    user.savedRoutes = data.savedRoutes;
                    localStorage.setItem('user', JSON.stringify(user));
                } else {
                    if (window.showToast) window.showToast('Помилка збереження: ' + (data.message || ''), 'error');
                }
            } catch (err) { if (window.showToast) window.showToast('Помилка з\'єднання з сервером', 'error'); }
        });
    }

    window.renderReviews = function(route) {
        const user = JSON.parse(localStorage.getItem('user'));
        const reviews = route.reviews || [];
        
        if (reviewsCountEl) reviewsCountEl.textContent = reviews.length;

        if (user) {
            loginToReviewMsg.style.display = 'none';
            addReviewBox.style.display = 'block'; 
            
            submitReviewBtn.removeAttribute('data-edit-review-id');
            submitReviewBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Відправити відгук';
            currentRatingValue = 0;
            updateStarsUI(0);
            reviewTextInput.value = '';
        } else {
            addReviewBox.style.display = 'none';
            loginToReviewMsg.style.display = 'block';
            loginToReviewMsg.textContent = 'Увійдіть в акаунт, щоб залишити відгук.';
        }

        if (reviews.length === 0) {
            reviewsListEl.innerHTML = '<p style="text-align:center; color:#999; font-size: 0.9rem;">Ще немає відгуків. Будьте першим!</p>';
            return;
        }

        reviewsListEl.innerHTML = reviews.map(review => {
            const date = new Date(review.createdAt).toLocaleDateString('uk-UA');
            const starsHtml = Array(5).fill(0).map((_, i) => `<i class="fa-solid fa-star" style="color: ${i < review.rating ? '#f39c12' : '#ccc'}"></i>`).join('');
            
            const isMyReview = user && user.id === review.user;
            const actionButtons = isMyReview ? `
                <div style="margin-top: 10px; border-top: 1px dashed var(--border-color); padding-top: 8px;">
                    <button onclick="window.editReview('${route._id}', '${review._id}', \`${review.text.replace(/`/g, "'")}\`, ${review.rating})" style="background:transparent; border:none; color:#3498db; cursor:pointer; font-size:0.85rem; margin-right:15px;"><i class="fa-solid fa-pen"></i> Редагувати</button>
                    <button onclick="window.deleteReview('${route._id}', '${review._id}')" style="background:transparent; border:none; color:#e74c3c; cursor:pointer; font-size:0.85rem;"><i class="fa-solid fa-trash"></i> Видалити</button>
                </div>
            ` : '';

            return `
            <div class="review-card">
                <div class="review-card-header">
                    <strong onclick="window.openPublicProfile('${review.user}')" style="cursor: pointer; color: var(--primary-color); text-decoration: underline;" title="Переглянути профіль">${review.username}</strong>
                    <span class="review-card-date">${date}</span>
                </div>
                <div class="review-stars">${starsHtml}</div>
                <p class="review-card-text">${review.text}</p>
                ${actionButtons}
            </div>
        `}).reverse().join(''); 
    }

    window.openPublicProfile = async (userId) => {
        const modal = document.getElementById('public-profile-modal');
        const res = await window.api.getPublicProfile(userId);
        
        if (res.ok) {
            const data = res.data;
            document.getElementById('public-avatar').src = data.user.avatar || 'assets/default.jpg';
            document.getElementById('public-username').innerText = data.user.username;
            document.getElementById('public-date').innerText = new Date(data.user.createdAt || Date.now()).toLocaleDateString('uk-UA');
            document.getElementById('public-reviews-count').innerText = data.reviewCount;
            document.getElementById('public-routes-count').innerText = data.publicRoutes.length;
            
            const routesList = document.getElementById('public-routes-list');
            
            if (data.publicRoutes.length > 0) {
                routesList.innerHTML = data.publicRoutes.map(r => {
                    const displayImg = r.image || 'assets/default.jpg';
                    return `
                    <div style="background: var(--bg-input); border: 1px solid var(--border-color); border-radius: 12px; overflow: hidden; cursor: pointer; transition: transform 0.2s, box-shadow 0.2s; box-shadow: 0 4px 6px rgba(0,0,0,0.05);" 
                         onmouseover="this.style.transform='translateY(-5px)'; this.style.boxShadow='0 8px 15px rgba(0,0,0,0.1)';" 
                         onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 4px 6px rgba(0,0,0,0.05)';"
                         onclick="window.selectRoute('${r._id}'); document.getElementById('public-profile-modal').style.display='none';">
                        <img src="${displayImg}" style="width: 100%; height: 120px; object-fit: cover; border-bottom: 1px solid var(--border-color);">
                        <div style="padding: 12px;">
                            <strong style="color: var(--text-main); display: block; margin-bottom: 8px; font-size: 1.05rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.title}</strong>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-size: 0.85rem; color: #f39c12; font-weight: bold;"><i class="fa-solid fa-star"></i> ${r.rating}</span>
                                <span style="font-size: 0.8rem; color: var(--text-muted);"><i class="fa-regular fa-clock"></i> ${r.duration || '—'}</span>
                            </div>
                        </div>
                    </div>
                `}).join('');
            } else {
                routesList.innerHTML = `
                    <div style="grid-column: 1 / -1; text-align: center; padding: 40px 20px; color: var(--text-muted); background: var(--bg-input); border-radius: 12px; border: 1px dashed var(--border-color);">
                        <i class="fa-solid fa-route" style="font-size: 3rem; margin-bottom: 15px; color: #ccc;"></i>
                        <p style="margin: 0; font-size: 1.1rem;">У цього користувача ще немає публічних маршрутів.</p>
                    </div>`;
            }
            modal.style.display = 'flex';
        } else {
            if (window.showToast) window.showToast('Не вдалося завантажити профіль', 'error');
        }
    };

    window.editReview = (routeId, reviewId, text, rating) => {
        reviewTextInput.value = text;
        currentRatingValue = rating;
        updateStarsUI(rating);
        
        submitReviewBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Зберегти зміни';
        submitReviewBtn.dataset.editReviewId = reviewId; 
        
        addReviewBox.scrollIntoView({ behavior: 'smooth' });
    };

    window.deleteReview = async (routeId, reviewId) => {
        if (!confirm("Ви впевнені, що хочете назавжди видалити цей відгук?")) return;
        const token = localStorage.getItem('token');
        const { ok, data } = await window.api.deleteReview(routeId, reviewId, token);
        if (ok) {
            if (window.showToast) window.showToast('Відгук видалено', 'success');
            const index = window.allRoutes.findIndex(r => r._id === routeId);
            if (index !== -1) window.allRoutes[index] = data.route;
            window.renderReviews(data.route);
            window.applyFiltersAndRender(true);
        }
    };

    starIcons.forEach(star => {
        star.addEventListener('mouseover', function() { updateStarsUI(this.getAttribute('data-value')); });
        star.addEventListener('mouseout', function() { updateStarsUI(currentRatingValue); });
        star.addEventListener('click', function() {
            currentRatingValue = this.getAttribute('data-value');
            updateStarsUI(currentRatingValue);
        });
    });

    function updateStarsUI(rating) {
        starIcons.forEach(star => {
            if (star.getAttribute('data-value') <= rating) star.classList.add('active');
            else star.classList.remove('active');
        });
    }

    if (submitReviewBtn) {
        submitReviewBtn.addEventListener('click', async () => {
            if (currentRatingValue === 0) { if (window.showToast) window.showToast('Будь ласка, оберіть оцінку (зірочки)!', 'error'); return; }
            if (reviewTextInput.value.trim().length < 5) { if (window.showToast) window.showToast('Напишіть хоча б кілька слів.', 'error'); return; }

            const token = localStorage.getItem('token');
            const routeId = submitReviewBtn.dataset.routeId;
            const editReviewId = submitReviewBtn.dataset.editReviewId; 

            submitReviewBtn.disabled = true;
            submitReviewBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Збереження...';

            try {
                let response;
                if (editReviewId) {
                    response = await window.api.updateReview(routeId, editReviewId, currentRatingValue, reviewTextInput.value, token);
                } else {
                    response = await window.api.addReview(routeId, currentRatingValue, reviewTextInput.value, token);
                }

                const { ok, data } = response;
                if (ok) {
                    if (window.showToast) window.showToast(editReviewId ? 'Відгук оновлено!' : 'Дякуємо за ваш відгук!', 'success');
                    const index = window.allRoutes.findIndex(r => r._id === routeId);
                    if (index !== -1) window.allRoutes[index] = data.route;
                    
                    window.renderReviews(data.route); 
                    window.applyFiltersAndRender(true);
                } else {
                    if (window.showToast) window.showToast(data.message || 'Помилка', 'error');
                }
            } catch (err) {
                if (window.showToast) window.showToast('Помилка з\'єднання', 'error');
            } finally {
                submitReviewBtn.disabled = false;
            }
        });
    }

    function checkUrlForViewRoute() {
        const urlParams = new URLSearchParams(window.location.search);
        const routeIdFromUrl = urlParams.get('routeId');
        if (routeIdFromUrl) {
            window.selectRoute(routeIdFromUrl);
            window.history.replaceState({}, document.title, "/");
        }
    }

    let isRegisterMode = false;
    
    function updateModalUI() {
        const title = authModal.querySelector('h2');
        const usernameInput = document.getElementById('username-input');
        const submitBtn = document.getElementById('submit-auth');

        if (isRegisterMode) {
            title.textContent = "Реєстрація"; usernameInput.style.display = 'block';
            submitBtn.textContent = 'Зареєструватись'; toggleModeBtn.textContent = 'Вже є акаунт? Увійти';
        } else {
            title.textContent = "Вхід"; usernameInput.style.display = 'none';
            submitBtn.textContent = 'Увійти'; toggleModeBtn.textContent = 'Немає акаунту? Зареєструватись';
        }
    }

    window.showAuthModal = (isRegister = false) => {
        isRegisterMode = isRegister;
        updateModalUI();
        authModal.style.display = 'flex';
    };

    function updateHeader(user) {
        const userPanel = document.getElementById('user-panel');
        const authButtons = document.getElementById('auth-buttons');
        
        if (user) {
            authButtons.style.display = 'none'; userPanel.style.display = 'flex';
            document.getElementById('user-name').textContent = user.username;
            document.getElementById('user-avatar').src = user.avatar || 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
        } else {
            authButtons.style.display = 'flex'; userPanel.style.display = 'none';
        }
        window.applyFiltersAndRender(true);
        
        if (detailsPanel.style.display === 'block') {
            const currentRouteId = saveRouteBtn.dataset.routeId;
            const route = window.allRoutes.find(r => r._id === currentRouteId);
            if (route) window.renderReviews(route);
        }
    }

    if(loginBtn) loginBtn.onclick = (e) => { e.preventDefault(); window.showAuthModal(false); };
    if(registerBtn) registerBtn.onclick = (e) => { e.preventDefault(); window.showAuthModal(true); };
    if(closeBtn) closeBtn.onclick = () => authModal.style.display = 'none';
    window.onclick = (e) => { if (e.target == authModal) authModal.style.display = 'none'; };
    if(toggleModeBtn) toggleModeBtn.onclick = () => { isRegisterMode = !isRegisterMode; updateModalUI(); };

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email-input').value;
        const password = document.getElementById('password-input').value;
        const username = document.getElementById('username-input').value;

        try {
            let response;
            if (isRegisterMode) response = await window.api.register(username, email, password);
            else response = await window.api.login(email, password);

            const { ok, data } = response;

            if (ok) {
                if (isRegisterMode) {
                     const userId = data.userId;
                     const modalContent = authModal.querySelector('.modal-content');
                     modalContent.innerHTML = `<div style="text-align:center; padding:20px;"><div class="spinner" style="margin:0 auto 15px;"></div><h3>Перевірте пошту!</h3><p>Ми надіслали лист на ${email}.</p></div>`;
                     
                     const interval = setInterval(async () => {
                         const status = await window.api.checkStatus(userId);
                         if(status.verified) {
                             clearInterval(interval);
                             localStorage.setItem('token', status.token);
                             localStorage.setItem('user', JSON.stringify(status.user));
                             updateHeader(status.user);
                             if (window.showToast) window.showToast('Реєстрація успішна!', 'success');
                             setTimeout(() => location.reload(), 1500);
                         }
                     }, 3000);
                } else {
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user', JSON.stringify(data.user));
                    updateHeader(data.user);
                    authModal.style.display = 'none';
                    if (window.showToast) window.showToast('Ви успішно увійшли!', 'success'); 
                }
            } else {
                if (window.showToast) window.showToast(data.message, 'error'); 
            }
        } catch (err) {
            if (window.showToast) window.showToast('Помилка з\'єднання з сервером', 'error');
        }
    });

    document.getElementById('user-panel').onclick = () => window.location.href = '/profile.html';
    
    if (startPointInput) {
        startPointInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            window.applyFiltersAndRender(false);
            searchTimeout = setTimeout(() => { window.applyFiltersAndRender(true); }, 800);
        });
    }

    if (sortSelect) sortSelect.addEventListener('change', () => window.applyFiltersAndRender(true));

    const savedUser = JSON.parse(localStorage.getItem('user'));
    if (savedUser) updateHeader(savedUser);

    window.fetchRoutes();
});