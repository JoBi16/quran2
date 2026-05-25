import http.server
import os

class SPAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=os.path.dirname(os.path.abspath(__file__)), **kwargs)

    def do_GET(self):
        if self.path.startswith('/assets/') or self.path.startswith('/images/') or self.path == '/sitemap.xml' or self.path == '/favicon.ico':
            return super().do_GET()
        if self.path == '/' or self.path == '':
            self.path = '/index.html'
            return super().do_GET()
        page_path = self.path.lstrip('/')
        full_path = os.path.join(self.directory, page_path, 'index.html')
        if os.path.isfile(full_path):
            self.path = os.path.join(page_path, 'index.html')
            return super().do_GET()
        self.path = '/index.html'
        return super().do_GET()

if __name__ == '__main__':
    port = 8080
    server = http.server.HTTPServer(('0.0.0.0', port), SPAHandler)
    print(f'Server running at http://localhost:{port}')
    server.serve_forever()
