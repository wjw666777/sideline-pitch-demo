pipeline {
  agent any

  options {
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timeout(time: 15, unit: 'MINUTES')
    timestamps()
  }

  triggers {
    pollSCM('H/5 * * * *')
  }

  environment {
    SERVER_HOST = '49.232.32.118'
    SERVER_USER = 'ubuntu'
    REMOTE_DIR = '/home/ubuntu/sideline'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Backend Check & Test') {
      steps {
        dir('server') {
          sh '''
            set -e
            if command -v node >/dev/null 2>&1; then
              npm run check
              npm test
            elif command -v docker >/dev/null 2>&1; then
              docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npm ci --omit=dev && npm run check && npm test"
            else
              echo "Jenkins 主机没有 node 或 docker，无法执行后端检查" >&2
              exit 1
            fi
          '''
        }
      }
    }

    stage('Deploy Backend') {
      when {
        branch 'master'
      }
      steps {
        withCredentials([
          sshUserPrivateKey(
            credentialsId: 'tencent-lighthouse-ssh',
            keyFileVariable: 'SSH_KEY',
            usernameVariable: 'SSH_USER'
          )
        ]) {
          sh '''
            set -e
            mkdir -p ~/.ssh && chmod 700 ~/.ssh
            SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$HOME/.ssh/known_hosts"
            SSH_TARGET="$SSH_USER@$SERVER_HOST"

            ssh $SSH_OPTS "$SSH_TARGET" "mkdir -p $REMOTE_DIR/deploy $REMOTE_DIR/server"

            tar -C . --exclude='server/node_modules' -czf - server \
              | ssh $SSH_OPTS "$SSH_TARGET" "tar -xzf - -C $REMOTE_DIR"

            scp $SSH_OPTS deploy/docker-compose.yml "$SSH_TARGET:$REMOTE_DIR/deploy/docker-compose.yml"

            ssh $SSH_OPTS "$SSH_TARGET" "cd $REMOTE_DIR/deploy && docker compose up -d --build api && docker compose ps api"
          '''
        }
      }
    }

    stage('Deploy Admin Web') {
      when {
        branch 'master'
      }
      steps {
        withCredentials([
          sshUserPrivateKey(
            credentialsId: 'tencent-lighthouse-ssh',
            keyFileVariable: 'SSH_KEY',
            usernameVariable: 'SSH_USER'
          )
        ]) {
          sh '''
            set -e
            SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$HOME/.ssh/known_hosts"
            SSH_TARGET="$SSH_USER@$SERVER_HOST"
            ADMIN_ROOT="/var/www/sideline-admin"

            ssh $SSH_OPTS "$SSH_TARGET" "test -w $ADMIN_ROOT || { echo '$ADMIN_ROOT 需要 ubuntu 可写权限'; exit 1; }; find $ADMIN_ROOT -mindepth 1 -maxdepth 1 -exec rm -rf {} +"

            tar -C admin-web --exclude='node_modules' -czf - . \
              | ssh $SSH_OPTS "$SSH_TARGET" "tar -xzf - -C $ADMIN_ROOT"
          '''
        }
      }
    }

    stage('Health Check') {
      when {
        branch 'master'
      }
      steps {
        withCredentials([
          sshUserPrivateKey(
            credentialsId: 'tencent-lighthouse-ssh',
            keyFileVariable: 'SSH_KEY',
            usernameVariable: 'SSH_USER'
          )
        ]) {
          sh '''
            set -e
            SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$HOME/.ssh/known_hosts"
            ssh $SSH_OPTS "$SSH_USER@$SERVER_HOST" "curl -fsS http://127.0.0.1:3100/api/public/health"
            ssh $SSH_OPTS "$SSH_USER@$SERVER_HOST" "curl -fsS -o /dev/null -w 'admin_http=%{http_code}\\n' http://127.0.0.1/"
          '''
        }
      }
    }
  }

  post {
    success {
      echo "后端部署成功：https://deyufc.com / http://$SERVER_HOST:80"
    }
    failure {
      echo "后端部署失败，请查看 Jenkins 构建日志"
    }
  }
}
