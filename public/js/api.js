

window.api = {
    async fetchRoutes() {
        const res = await fetch('/api/routes');
        if (!res.ok) throw new Error('Помилка завантаження маршрутів');
        return await res.json();
    },

    async login(email, password) {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        return { ok: res.ok, data };
    },

    async register(username, email, password) {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });
        const data = await res.json();
        return { ok: res.ok, data };
    },

    async checkStatus(userId) {
        const res = await fetch(`/api/auth/check-status/${userId}`);
        return await res.json();
    },

    async saveRoute(routeId, activeIndices, token) {
        const res = await fetch('/api/user/saved-routes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ routeId, activeStopIndices: activeIndices })
        });
        const data = await res.json();
        return { ok: res.ok, data };
    },

    async updateProfile(formData, token) {
        const res = await fetch('/api/user/profile', {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData 
        });
        const data = await res.json();
        return { status: res.status, ok: res.ok, data };
    },

    async getSavedRoutes(token) {
        const res = await fetch('/api/user/saved-routes', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!res.ok) throw new Error('Помилка завантаження маршрутів');
        return await res.json();
    },

    async deleteSavedRoute(routeId, token) {
        const res = await fetch(`/api/user/saved-routes/${routeId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        return { ok: res.ok };
    },
    async addReview(routeId, rating, text, token) {
        const res = await fetch(`/api/routes/${routeId}/reviews`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ rating, text })
        });
        const data = await res.json();
        return { ok: res.ok, data };
    },
    async fetchMyCreatedRoutes(token) {
        try {
            const res = await fetch('/api/routes/my-created', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!res.ok) throw new Error('Помилка завантаження');
            return await res.json();
        } catch (err) {
            console.error(err);
            return [];
        }
    },
    async deleteCreatedRoute(routeId, token) {
        try {
            const res = await fetch(`/api/routes/${routeId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            return { ok: res.ok, data };
        } catch (err) {
            console.error(err);
            return { ok: false, data: { message: "Помилка з'єднання" } };
        }
    },
    async updateRoute(routeId, routeData, token) {
        try {
            const res = await fetch(`/api/routes/${routeId}`, {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}` 
                },
                body: JSON.stringify(routeData)
            });
            const data = await res.json();
            return { ok: res.ok, data };
        } catch (err) {
            console.error(err);
            return { ok: false, data: { message: "Помилка з'єднання" } };
        }
    },
    updateReview: async (routeId, reviewId, rating, text, token) => {
        try {
            const res = await fetch(`/api/routes/${routeId}/reviews/${reviewId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ rating, text })
            });
            const data = await res.json();
            return { ok: res.ok, data };
        } catch (error) { return { ok: false, data: { message: "Network Error" } }; }
    },

    deleteReview: async (routeId, reviewId, token) => {
        try {
            const res = await fetch(`/api/routes/${routeId}/reviews/${reviewId}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            const data = await res.json();
            return { ok: res.ok, data };
        } catch (error) { return { ok: false, data: { message: "Network Error" } }; }
    },

    getPublicProfile: async (userId) => {
        try {
            const res = await fetch(`/api/user/public/${userId}`);
            const data = await res.json();
            return { ok: res.ok, data };
        } catch (error) { return { ok: false, data: { message: "Network Error" } }; }
    },
};