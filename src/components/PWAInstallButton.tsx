import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { ModalShell } from './Modals';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer';
  onInstalled?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
  onInstalled,
}) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState<'ios' | 'android' | null>(null);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onInstalled) onInstalled();
      return;
    }
    if (isIOS) {
      setShowGuide('ios');
      return;
    }
    if (isAndroid) {
      setShowGuide('android');
    }
  };

  const shouldShowButton = isInstallable || isIOS || (variant === 'drawer' && isAndroid);
  if (!shouldShowButton) {
    return null;
  }

  return (
    <>
      {variant === 'drawer' ? (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded text-sm font-bold bg-white text-[#0A0A0A] hover:bg-neutral-200 transition-colors cursor-pointer"
        >
          <Smartphone className="w-4 h-4 shrink-0" />
          <span>تثبيت التطبيق على الشاشة الرئيسية</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          title="تثبيت TOUCHLINE HUB كتطبيق على جهازك"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-neutral-600 text-white rounded hover:bg-white hover:text-[#0A0A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">تثبيت التطبيق</span>
          <span className="sm:hidden">تثبيت</span>
        </button>
      )}

      {showGuide && (
        <ModalShell
          title="تثبيت TOUCHLINE HUB على الهاتف"
          onClose={() => setShowGuide(null)}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-sm text-neutral-800">
            {showGuide === 'ios' ? (
              <ol className="space-y-2 pr-5 list-decimal m-0 leading-relaxed">
                <li>
                  اضغط على زر <strong>المشاركة (Share)</strong> في شريط متصفح Safari.
                </li>
                <li>
                  مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>
                  اضغط <strong>إضافة</strong> ليظهر تطبيق <strong>TOUCHLINE</strong> في شاشة هاتفك
                  ويعمل في نافذة مستقلة.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 pr-5 list-decimal m-0 leading-relaxed">
                <li>
                  افتح قائمة المتصفح (<strong>⋮</strong>) في الزاوية العلوية من Chrome أو Edge.
                </li>
                <li>
                  اختر <strong>تثبيت التطبيق (Install app)</strong> أو{' '}
                  <strong>الإضافة إلى الشاشة الرئيسية</strong>.
                </li>
                <li>
                  أكّد التثبيت ليُفتح تطبيق <strong>TOUCHLINE HUB</strong> كتطبيق مستقل بدون شريط
                  المتصفح.
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(null)}
              className="w-full py-2.5 bg-[#0A0A0A] text-white text-xs font-bold rounded hover:bg-neutral-800 cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded bg-[#0A0A0A] border border-neutral-700 px-3.5 py-2 text-xs font-bold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>لا يوجد اتصال بالإنترنت — يتم عرض الواجهة المخزنة مؤقتاً</span>
    </div>
  );
};
