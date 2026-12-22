import { type ReactNode, useEffect, useState } from 'react';
import { save } from '../../lib/download';
import { describeFile, type FileInfo, viewer } from '../../lib/files';
import { DownloadIcon, FileIcon, TabIcon } from '../../lib/icons';
import { fetchFile } from '../../lib/moodle';
import { fileRoute } from '../../lib/routes';
import { useMoodle } from './context';

const DOWNLOADING = 'Descargando, no cierres esta ventana…';

/** Los PDF y las imágenes se abren en una pestaña de la extensión; lo demás se descarga. */
export function FileLink({ file, children }: { file: FileInfo; children: ReactNode }) {
  const { baseUrl, token } = useMoodle();
  const [status, setStatus] = useState('');
  if (viewer(file.name)) return <a href={fileRoute(file)} target="_blank">{children}</a>;
  const download = async () => {
    setStatus(DOWNLOADING);
    try {
      save(await fetchFile(baseUrl, token, file.url), file.name);
      setStatus('');
    } catch (error) {
      setStatus((error as Error).message);
    }
  };
  return (
    <>
      <button className="link" onClick={download} disabled={status === DOWNLOADING}>{children}</button>
      <span role="status" className="muted">{status && ` ${status}`}</span>
    </>
  );
}

export function Files({ files }: { files: FileInfo[] }) {
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.url}>
          <FileIcon />
          <div>
            <FileLink file={file}>{file.name}</FileLink>
            <p className="muted">{describeFile(file)}</p>
          </div>
          {viewer(file.name) ? <TabIcon /> : <DownloadIcon />}
        </li>
      ))}
    </ul>
  );
}

/** Un PDF o una imagen, a pantalla completa. */
export function FilePage({ file }: { file: FileInfo }) {
  const { baseUrl, token } = useMoodle();
  const [blob, setBlob] = useState<{ data: Blob; url: string }>();
  const [error, setError] = useState('');
  const kind = viewer(file.name);
  useEffect(() => {
    let url = '';
    let live = true;
    fetchFile(baseUrl, token, file.url).then(
      (data) => {
        if (!live) return;
        // Se fija el tipo: un archivo que solo dice ser PDF no debe abrirse como página dentro de la extensión.
        url = URL.createObjectURL(kind === 'pdf' ? new Blob([data], { type: 'application/pdf' }) : data);
        setBlob({ data, url });
      },
      (failure: Error) => live && setError(failure.message),
    );
    return () => {
      live = false;
      URL.revokeObjectURL(url);
    };
  }, [file.url, token]);
  return (
    <div className="viewer">
      <header>
        <h1>{file.name}</h1>
        <button onClick={() => save(blob!.data, file.name)} disabled={!blob}>Descargar</button>
      </header>
      {error && <p className="notice" role="status">{error}</p>}
      {!blob && !error && <p className="muted" role="status">Abriendo…</p>}
      {blob && (kind === 'pdf' ? <iframe src={blob.url} title={file.name} /> : <main><img src={blob.url} alt={file.name} /></main>)}
    </div>
  );
}
