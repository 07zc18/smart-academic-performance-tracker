import { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

export default function InstallApp() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    setIsInstalled(standalone);

    const ios = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    setIsIOS(ios);

    const handlePrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      setShowInstructions(false);
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const install = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      await installPrompt.userChoice;
      setInstallPrompt(null);
    } else if (isIOS) {
      setShowInstructions(value => !value);
    }
  };

  if (isInstalled || (!installPrompt && !isIOS)) {
    return null;
  }

  return (
    <div className="install-app">
      <button className="install-button" onClick={install}>
        <Download size={15} />
        Install SAPT
      </button>

      {showInstructions && (
        <div className="install-instructions">
          <button
            className="install-close"
            onClick={() => setShowInstructions(false)}
            aria-label="Close installation instructions"
          >
            <X size={15} />
          </button>
          <b>Install SAPT on your iPhone or iPad</b>
          <p>1. Tap the Share button in Safari.</p>
          <p>2. Select "Add to Home Screen".</p>
          <p>3. Tap "Add" to finish.</p>
        </div>
      )}
    </div>
  );
}
