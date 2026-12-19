from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4
import os, secrets
from fastapi import FastAPI, Depends, HTTPException, Request, Response, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import create_engine, String, Integer, Float, Boolean, DateTime, ForeignKey, Text, func, inspect, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker, Session
from passlib.context import CryptContext
from starlette.middleware.sessions import SessionMiddleware
from starlette.staticfiles import StaticFiles