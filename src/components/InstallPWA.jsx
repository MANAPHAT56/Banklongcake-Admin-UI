import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from './ui';

export default function InstallPWA() {
  const [prompt, setPrompt] = useState(() => window.deferredPrompt ?? null);

  useEffect(() => {
    const handlePrompt = (event) => {
      event.preventDefault();
      setPrompt(event);
    };
    window.addEventListener('beforeinstallprompt', handlePrompt);
    return () => window.removeEventListener('beforeinstallprompt', handlePrompt);
  }, []);

  if (!prompt) return null;

  async function install() {
    prompt.prompt();
    await prompt.userChoice;
    window.deferredPrompt = null;
    setPrompt(null);
  }

  return (
    <aside className="border-t border-line p-4">
      <p className="text-sm text-fg-secondary">ติดตั้งเป็นแอปเพื่อเปิดจากหน้าจอหลัก</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" Icon={Download} onClick={install}>ติดตั้งแอป</Button>
        <Button size="sm" variant="ghost" onClick={() => setPrompt(null)}>ไว้ทีหลัง</Button>
      </div>
    </aside>
  );
}
