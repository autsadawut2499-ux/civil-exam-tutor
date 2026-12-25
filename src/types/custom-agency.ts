export type CustomAgency = {
  id: string;
  slug: string;
  title: string;
  imageDataUrl: string | null;
  examTopics: string;
  accent: string;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CustomAgencyInput = {
  title: string;
  imageDataUrl?: string | null;
  examTopics: string;
  accent?: string;
};
