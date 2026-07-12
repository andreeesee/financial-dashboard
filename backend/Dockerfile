FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (all deps including devDeps for build)
RUN npm install

# Copy application code
COPY . .

# Remove devDependencies for production (optional - keeps image smaller)
# Uncomment the line below if you want a smaller production image
# RUN npm prune --production

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:' + (process.env.PORT || 5000) + '/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

EXPOSE 5000

CMD ["node", "server.js"]
