import { useState } from 'react';
import toast from 'react-hot-toast';
import { cardApi, CardData } from '../api/card';
import { publicCardUrl } from '../config/site';
import { downloadBlob } from '../lib/download';

/** Copy, share and download actions for a card. `username` and name may be unsaved edits. */
export function useCardSharing(
  card: Pick<CardData, 'id' | 'username' | 'displayName'> | undefined,
) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState<'qr' | 'vcf' | null>(null);
  const url = publicCardUrl(card?.username || '');
  const filename = card?.username || 'card';

  const copyLink = () => {
    navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success('Link copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({ title: card?.displayName, url });
    } catch {
      // The visitor closed the share sheet.
    }
  };

  const downloadQR = async () => {
    if (!card) return;
    setDownloading('qr');
    try {
      const res = await cardApi.getQRCode(card.id);
      downloadBlob(res.data, `${filename}-qr.png`);
    } catch {
      toast.error('Failed to download QR code');
    } finally {
      setDownloading(null);
    }
  };

  const downloadVCF = async () => {
    if (!card) return;
    setDownloading('vcf');
    try {
      const res = await cardApi.getVCF(card.id);
      downloadBlob(res.data, `${filename}.vcf`);
    } catch {
      toast.error('Failed to download vCard');
    } finally {
      setDownloading(null);
    }
  };

  return { copied, downloading, copyLink, share, downloadQR, downloadVCF };
}

export type CardSharing = ReturnType<typeof useCardSharing>;
