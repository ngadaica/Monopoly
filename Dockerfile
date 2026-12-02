FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY CaroXO/CaroXO.csproj CaroXO/
RUN dotnet restore CaroXO/CaroXO.csproj

COPY CaroXO/ CaroXO/
RUN dotnet publish CaroXO/CaroXO.csproj -c Release --no-restore -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://0.0.0.0:10000
EXPOSE 10000

COPY --from=build /app/publish/ ./
USER $APP_UID
ENTRYPOINT ["dotnet", "CaroXO.dll"]
