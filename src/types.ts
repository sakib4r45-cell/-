export interface Mosque {
  id: string;
  name: string;
  address: string;
  contributor: string;
  menu: string;
  mapsUrl: string;
  verifiedCount: number;
  incorrectCount: number;
}

export interface Feedback {
  id: string;
  userName: string;
  comment: string;
  timestamp: string;
}
