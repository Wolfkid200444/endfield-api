export interface BulletinAggregateItem {
  cid: string;
  type: number;
  tab: string;
  orderType: number;
  orderWeight: number;
  displayType: string;
  startAt: number;
  focus: number;
  title: string;
}

export interface BulletinAggregateResponse {
  code: number;
  msg: string;
  data: {
    topicCid: string;
    type: number;
    lang: string;
    updatedAt: number;
    list: BulletinAggregateItem[];
  };
}

export interface BulletinDetailItem {
  cid: string;
  type: number;
  tab: string;
  orderType: number;
  orderWeight: number;
  displayType: string;
  focus: number;
  startAt: number;
  title: string;
  header: string;
  data: {
    html: string;
    linkType: number;
  };
  needRedDot: boolean;
  needPopup: boolean;
  version: number;
}

export interface BulletinDetailResponse {
  code: number;
  msg: string;
  data: BulletinDetailItem;
}

export interface WebNewsBulletinItem {
  cid: string;
  tab: string;
  sticky: boolean;
  title: string;
  author: string;
  displayTime: number;
  cover: string;
  extraCover: string;
  brief: string;
}

export interface WebNewsBulletinListResponse {
  code: number;
  msg: string;
  data: {
    list: WebNewsBulletinItem[];
    current: number;
    pageSize: number;
    total: number;
  };
}
