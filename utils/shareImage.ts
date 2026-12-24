import { toBlob } from 'html-to-image';

export async function shareAsPicture(
  ref: React.RefObject<HTMLElement | null>,
  fileName: string = 'result-share.png'
) {
  if (!ref.current) return;

  try {
    const blob = await toBlob(ref.current, {
      quality: 0.95,
      backgroundColor: '#ffffff', // avoid transparent background
      style: {
        transform: 'scale(1)', // Ensure it's not distorted
        transformOrigin: 'top left',
      }
    });

    if (!blob) throw new Error("Could not generate image.");

    const file = new File([blob], fileName, { type: 'image/png' });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'Calculator Result',
        text: 'Here are the results from PIR Panel Calculator.',
      });
    } else {
      // Fallback: Check if we can write to clipboard
      if (navigator.clipboard && navigator.clipboard.write) {
        const item = new ClipboardItem({ 'image/png': blob });
        await navigator.clipboard.write([item]);
        alert("Image copied to clipboard!");
      } else {
        // Fallback: download the file
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      }
    }
  } catch (error) {
    console.error('Error sharing image:', error);
    alert('Failed to generate or share image.');
  }
}