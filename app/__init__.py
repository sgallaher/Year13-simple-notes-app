from flask import Flask, render_template
from config import Config
from app.auth import auth
from flask_wtf.csrf import CSRFProtect

csrf = CSRFProtect()
def create_app():
    
    app = Flask(__name__)
    app.register_blueprint(auth)
    app.config.from_object(Config)
    csrf.init_app(app)
    @app.route("/")
    def home():       
        return render_template("index.html", message="You have 13 new messages")    
    return app