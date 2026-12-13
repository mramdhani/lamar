export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

export interface CurrentUserResponse {
  user: AuthUser;
}
