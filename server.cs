using System;
using System.IO;
using System.Net;
using System.Text;

class Program
{
    static void Main()
    {
        string root = Path.GetDirectoryName(typeof(Program).Assembly.Location);
        int port = 8080;

        var server = new HttpListener();
        server.Prefixes.Add("http://localhost:" + port + "/");
        server.Start();

        Console.WriteLine("Server running at http://localhost:" + port);
        Console.WriteLine("Press Ctrl+C to stop.");

        while (true)
        {
            var ctx = server.GetContext();
            try
            {
                string path = ctx.Request.Url.AbsolutePath;
                if (path == "/") path = "/index.html";

                string localPath = root + path.Replace('/', Path.DirectorySeparatorChar);

                if (!File.Exists(localPath))
                {
                    string dirIndex = Path.Combine(localPath, "index.html");
                    localPath = File.Exists(dirIndex) ? dirIndex : Path.Combine(root, "index.html");
                }

                if (File.Exists(localPath))
                {
                    string ext = Path.GetExtension(localPath).ToLower();
                    string mime = "application/octet-stream";
                    switch (ext)
                    {
                        case ".html": mime = "text/html; charset=utf-8"; break;
                        case ".css":  mime = "text/css; charset=utf-8"; break;
                        case ".js":   mime = "application/javascript; charset=utf-8"; break;
                        case ".png":  mime = "image/png"; break;
                        case ".jpg":
                        case ".jpeg": mime = "image/jpeg"; break;
                        case ".gif":  mime = "image/gif"; break;
                        case ".svg":  mime = "image/svg+xml"; break;
                        case ".xml":  mime = "application/xml; charset=utf-8"; break;
                        case ".ico":  mime = "image/x-icon"; break;
                    }

                    byte[] data = File.ReadAllBytes(localPath);
                    ctx.Response.ContentType = mime;
                    ctx.Response.ContentLength64 = data.Length;
                    ctx.Response.OutputStream.Write(data, 0, data.Length);
                }
                else
                {
                    ctx.Response.StatusCode = 404;
                    byte[] data = Encoding.UTF8.GetBytes("404 Not Found");
                    ctx.Response.OutputStream.Write(data, 0, data.Length);
                }
            }
            catch { }
            finally { ctx.Response.OutputStream.Close(); }
        }
    }
}
