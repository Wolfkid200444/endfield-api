import type { SkportResponse } from "./common.js";

export interface TokenResponse {
  data: {
    token: string;
    hgId: string;
    email: string;
    isLatestUserAgreement: boolean;
  };
  msg: string;
  status: number;
  type: string;
}

export interface UserBasicInfo {
  data: {
    hgId: string;
    email: string;
    realEmail: string;
    isLatestUserAgreement: boolean;
    nickName: string;
    emailSubscription: boolean;
    extension: {
      firebaseHashedInfo: string;
    };
    ageGate: {
      ageAuthState: number;
      bindEmail: boolean;
      parentAuthState: number;
      regionInfo: Record<string, string>;
      regionCode: string;
    };
  };
  msg: string;
  status: number;
  type: string;
}

export interface OAuth2GrantData {
  uid: string;
  code: string;
  token?: string;
  hgId?: string;
}

export interface OAuth2GrantResponse {
  data: OAuth2GrantData;
  msg: string;
  status: number;
  type: string;
}

export interface CredentialData {
  cred: string;
  userId: string;
  token: string;
  userKind: number;
  roleId: string;
}

export type CredentialResponse = SkportResponse<CredentialData>;

export interface AuthRefreshResponse {
  code: number;
  message: string;
  timestamp: string;
  data: {
    token: string;
  };
}

export interface U8TokenByUidResponse {
  data: {
    token: string;
  };
  msg: string;
  status: number;
}

export interface AccountTokenCookieResponse {
  code: number;
  data: {
    content: string;
  };
  msg: string;
}

export interface BindingRole {
  roleId: string;
  serverId: number;
  serverName: string;
  level: number;
}

export interface BindingInfo {
  roleId: string;
  uid: string;
  level: number;
  nickName: string;
  serverId: number;
  serverName: string;
  isChosen: boolean;
  region: string;
  bindId: string;
  isDelete: boolean;
  roles?: BindingRole[];
}

export interface PlayerBinding {
  gameId: number;
  bindingList: BindingInfo[];
  appCode?: string;
}

export type PlayerBindingResponse = SkportResponse<{
  list: PlayerBinding[];
}>;

/**
 * Combined result returned by `EndfieldClient.refreshCredentials`.
 */
export type RefreshedCredentials = OAuth2GrantData & CredentialData;

/**
 * Combined result returned by `EndfieldClient.generateCredByU8Token`.
 */
export type U8Credentials = Omit<OAuth2GrantData, "token"> & {
  token: string;
};
