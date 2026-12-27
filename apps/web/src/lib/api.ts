const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('jonny_token', token);
    } else {
      localStorage.removeItem('jonny_token');
    }
  }

  getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('jonny_token');
    }
    return this.token;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    } catch {
      throw new ApiError('Il server non risponde. Se era fermo può servirgli un minuto: riprova.', 0);
    }

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      const message = Array.isArray(error.message) ? 'Controlla i dati inseriti' : error.message;
      throw new ApiError(res.status === 429 ? 'Troppi tentativi, riprova tra un minuto' : message || 'Qualcosa non ha funzionato, riprova', res.status);
    }

    return res.json();
  }

  // Auth
  async register(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role?: 'CLIENT' | 'PROFESSIONAL';
    address?: string;
    latitude?: number;
    longitude?: number;
  }) {
    return this.request<{ accessToken: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(email: string, password: string) {
    return this.request<{ accessToken: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async getMe() {
    return this.request<any>('/auth/me');
  }

  // Users
  async updateProfile(data: any) {
    return this.request<any>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async updateLocation(latitude: number, longitude: number) {
    return this.request<any>('/users/me/location', {
      method: 'PATCH',
      body: JSON.stringify({ latitude, longitude }),
    });
  }

  // Services
  async getServices(category?: string) {
    const query = category ? `?category=${category}` : '';
    return this.request<any[]>(`/services${query}`);
  }

  // Matching
  async searchProfessionals(params: { category: string; latitude: number; longitude: number }) {
    return this.request<any[]>(`/matching/search?category=${params.category}&latitude=${params.latitude}&longitude=${params.longitude}&maxDistance=20`);
  }

  // Professionals
  async getPublicProfile(id: string) {
    return this.request<any>(`/professionals/${id}/public`);
  }

  async getCalendar(id: string, duration: number) {
    return this.request<{ date: string; slots: string[] }[]>(`/professionals/${id}/calendar?duration=${duration}`);
  }

  async getMyProfessionalProfile() {
    return this.request<any>('/professionals/me');
  }

  async updateProfessionalProfile(data: any) {
    return this.request<any>('/professionals/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async setAvailability(slots: { dayOfWeek: number; startTime: string; endTime: string }[]) {
    return this.request<any>('/professionals/me/availability', {
      method: 'POST',
      body: JSON.stringify({ slots }),
    });
  }

  async addService(serviceId: string, customRate?: number) {
    return this.request<any>(`/professionals/me/services/${serviceId}`, {
      method: 'POST',
      body: JSON.stringify({ customRate }),
    });
  }

  async removeService(serviceId: string) {
    return this.request<any>(`/professionals/me/services/${serviceId}`, {
      method: 'DELETE',
    });
  }

  // Bookings
  async createBooking(data: {
    professionalId: string;
    serviceId: string;
    scheduledAt: string;
    duration?: number;
    notes?: string;
    address?: string;
  }) {
    return this.request<any>('/bookings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getClientBookings() {
    return this.request<any[]>('/bookings/client');
  }

  async getProfessionalBookings() {
    return this.request<any[]>('/bookings/professional');
  }

  async updateBookingStatus(bookingId: string, status: string) {
    return this.request<any>(`/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async reviewBooking(bookingId: string, rating: number, comment?: string) {
    return this.request<any>(`/bookings/${bookingId}/review`, { method: 'POST', body: JSON.stringify({ rating, comment }) });
  }

  // Payments
  async releasePayment(bookingId: string) {
    return this.request<any>(`/payments/release/${bookingId}`, { method: 'POST' });
  }

  async getEarnings() {
    return this.request<any>('/payments/earnings');
  }

  // Messages
  async getConversations() {
    return this.request<any[]>('/messages/conversations');
  }

  async getMessages(userId: string, take?: number, skip?: number) {
    const query = new URLSearchParams();
    if (take) query.set('take', String(take));
    if (skip) query.set('skip', String(skip));
    const qs = query.toString();
    return this.request<any[]>(`/messages/conversation/${userId}${qs ? `?${qs}` : ''}`);
  }

  async sendMessage(receiverId: string, content: string) {
    return this.request<any>('/messages', {
      method: 'POST',
      body: JSON.stringify({ receiverId, content }),
    });
  }

  async markAsRead(userId: string) {
    return this.request<any>(`/messages/read/${userId}`, {
      method: 'PATCH',
    });
  }
}

export const api = new ApiClient();
